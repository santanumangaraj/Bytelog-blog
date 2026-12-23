import { ApiError } from "../utils/ApiError.js"
import { sendAdminNotice } from "../utils/mailer.utils.js"
import { findBlogByPk, updateBlog } from "../repository/blog.repository.js"
import { findUserByPk } from "../repository/auth.repository.js"
import {
    countPendingReportsFor,
    countReportsByStatus,
    createReport,
    findActiveAdminEmails,
    findAndCountReports,
    findBlogsForReports,
    findReportByPk,
    findUsersForReports,
} from "../repository/report.repository.js"
import { getSettings } from "./settings.service.js"
import { deleteCache } from "./redisCache.js"

const REASON_LABELS = {
    spam: "Spam",
    harassment: "Harassment or hate",
    inappropriate: "Inappropriate content",
    misinformation: "Misinformation",
    copyright: "Copyright",
    other: "Other",
}

// Checks the target exists and isn't the reporter's own; returns a short
// description for the admin email.
const describeTarget = async (reporterId, targetType, targetId) => {
    if (targetType === "blog") {
        const blog = await findBlogByPk(targetId)
        if (!blog || blog.status !== "published") throw new ApiError(404, "Blog not found")
        if (blog.author === reporterId) throw new ApiError(400, "You can't report your own blog")
        return { blog, label: `blog "${blog.title}"` }
    }
    const user = await findUserByPk(targetId)
    if (!user) throw new ApiError(404, "User not found")
    if (user.id === reporterId) throw new ApiError(400, "You can't report yourself")
    return { label: `user ${user.fullName} (@${user.username})` }
}

// Admin "auto-hide after N reports": archive a published blog once it has
// N pending reports. An admin can publish it again from the Blogs page.
const autoHideIfNeeded = async (blog) => {
    const { autoHideAfterReports } = (await getSettings()).moderation
    if (!autoHideAfterReports || blog.status !== "published") return false

    const pending = await countPendingReportsFor("blog", blog.id)
    if (pending < autoHideAfterReports) return false

    await updateBlog(blog, { status: "archived", publishedAt: null })
    await deleteCache("cache:blogs:*")
    return true
}

// Admin "email on new report". Never throws.
const notifyAdmins = async (reporter, label, reason, details, hidden) => {
    try {
        if (!(await getSettings()).notifications.emailOnNewReport) return
        const admins = await findActiveAdminEmails()
        await sendAdminNotice(admins, `New report: ${REASON_LABELS[reason]}`, [
            `${reporter.fullName} (@${reporter.username}) reported ${label}.`,
            `Reason: ${REASON_LABELS[reason]}${details ? ` — ${details}` : ""}`,
            hidden ? "The blog reached the auto-hide limit and has been archived." : "",
            "Review it in the admin panel under Reports.",
        ].filter(Boolean))
    } catch (error) {
        console.error("Report notice failed:", error.message)
    }
}

const submitReport = async (reporter, { targetType, targetId, reason, details }) => {
    const { blog, label } = await describeTarget(reporter.id, targetType, targetId)

    let report
    try {
        report = await createReport({ targetType, targetId, reportedBy: reporter.id, reason, details: details || null })
    } catch (error) {
        if (error.name === "SequelizeUniqueConstraintError") {
            throw new ApiError(409, "You've already reported this")
        }
        throw error
    }

    const hidden = blog ? await autoHideIfNeeded(blog) : false

    // Not awaited: the reader shouldn't wait on email.
    notifyAdmins(reporter, label, reason, details, hidden)

    return { id: report.id }
}

const getAdminReportsList = async ({ page = 1, limit = 8, status = "all" }) => {
    const pageNum = Number(page)
    const limitNum = Number(limit)
    const where = status === "all" ? {} : { status }

    const [{ rows, count }, counts] = await Promise.all([
        findAndCountReports({ where, offset: (pageNum - 1) * limitNum, limit: limitNum }),
        countReportsByStatus(),
    ])

    const idsOf = (type) => rows.filter((r) => r.targetType === type).map((r) => r.targetId)
    const [blogs, users] = await Promise.all([findBlogsForReports(idsOf("blog")), findUsersForReports(idsOf("user"))])
    const blogById = new Map(blogs.map((b) => [b.id, b]))
    const userById = new Map(users.map((u) => [u.id, u]))

    const mappedRows = rows.map((r) => {
        const blog = r.targetType === "blog" ? blogById.get(r.targetId) : null
        const user = r.targetType === "user" ? userById.get(r.targetId) : null
        return {
            id: r.id,
            targetType: r.targetType,
            targetId: r.targetId,
            targetTitle: blog?.title ?? user?.fullName ?? `Deleted ${r.targetType}`,
            targetSlug: blog?.slug ?? null,
            targetStatus: blog?.status ?? null,
            reportedBy: r.reporter?.fullName ?? "Deleted user",
            reason: REASON_LABELS[r.reason],
            details: r.details,
            status: r.status,
            createdAt: r.createdAt,
        }
    })

    return {
        rows: mappedRows,
        pagination: { page: pageNum, limit: limitNum, totalItems: count, totalPages: Math.ceil(count / limitNum) || 1 },
        counts,
    }
}

const setReportStatus = async (adminId, { reportId }, { status }) => {
    const report = await findReportByPk(reportId)
    if (!report) throw new ApiError(404, "Report not found")

    await report.update({
        status,
        reviewedBy: status === "pending" ? null : adminId,
        reviewedAt: status === "pending" ? null : new Date(),
    })
    return { id: report.id, status }
}

export { submitReport, getAdminReportsList, setReportStatus, REASON_LABELS }
