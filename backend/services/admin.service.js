import { Op } from "sequelize"
import { findAndCountAllBlogs, findBlogByPk, updateBlog } from "../repository/blog.repository.js"
import { findByPkWithAllFields, updateUser } from "../repository/auth.repository.js"
import { delBlogImgQueue } from "../queues/blog.queue.js"
import { deleteCache } from "./redisCache.js"
import { ApiError } from "../utils/ApiError.js"
import { getSettings, saveSection } from "./settings.service.js"
import { deleteFromStorage, uploadToStorage } from "../utils/storage.utils.js"
import {
    countUsersBefore,
    countBlogsBefore,
    countNewUsersPerDay,
    countBlogsPerMonthAndStatus,
    findCoverKeysByAuthor,
    countBlogsByStatus,
    findDistinctAuthorNames,
    findAndCountAllUsers,
    countBlogsPerAuthor,
    countLikesPerBlog,
    countUserStats,
} from "../repository/admin.repository.js"

const getAdminBlogsList = async ({ page = 1, limit = 8, query, status = "all", author = "all", sort = "newest" }) => {

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const offset = (pageNum - 1) * limitNum

    const where = {}

    if (status !== "all") {
        where.status = status
    }

    if (author !== "all") {
        where["$authorDetails.fullName$"] = author
    }

    if (query) {
        where[Op.or] = [
            { title: { [Op.like]: `%${query}%` } },
            { "$authorDetails.fullName$": { [Op.like]: `%${query}%` } },
        ]
    }

    const order = [["createdAt", sort === "oldest" ? "ASC" : "DESC"]]

    const include = [{
        association: "authorDetails",
        attributes: ["id", "username", "fullName", "email", "avatarImageUrl"],
    }]

    const [{ rows, count }, stats, authors] = await Promise.all([
        findAndCountAllBlogs({ where, include, order, offset, limit: limitNum }),
        countBlogsByStatus(),
        findDistinctAuthorNames(),
    ])

    const likeCounts = await countLikesPerBlog(rows.map((b) => b.id))

    const mappedRows = rows.map((b) => ({
        id: b.id,
        title: b.title,
        slug: b.slug,
        author: b.authorDetails?.fullName ?? "Unknown",
        status: b.status,
        views: b.views,
        likes: likeCounts.get(b.id) ?? 0,
        coverImageUrl: b.coverImageUrl,
        createdAt: b.createdAt,
    }))

    return {
        rows: mappedRows,
        pagination: {
            page: pageNum,
            limit: limitNum,
            totalItems: count,
            totalPages: Math.ceil(count / limitNum) || 1,
        },
        stats,
        authors,
    }
}

const getAdminUsersList = async ({ page = 1, limit = 8, query, role = "all", status = "all", sort = "newest" }) => {

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const offset = (pageNum - 1) * limitNum

    const where = {}

    if (status !== "all") {
        where.status = status
    }

    if (role !== "all") {
        where.role = role
    }

    if (query) {
        where[Op.or] = [
            { username: { [Op.like]: `%${query}%` } },
            { fullName: { [Op.like]: `%${query}%` } },
            { email: { [Op.like]: `%${query}%` } },
        ]
    }

    const order = [["createdAt", sort === "oldest" ? "ASC" : "DESC"]]

    const [{ rows, count }, statsBase] = await Promise.all([
        findAndCountAllUsers({ where, order, offset, limit: limitNum }),
        countUserStats(),
    ])

    const blogCounts = await countBlogsPerAuthor(rows.map((u) => u.id))

    const mappedRows = rows.map((u) => ({
        id: u.id,
        name: u.fullName,
        email: u.email,
        avatarUrl: u.avatarImageUrl,
        role: u.role,
        status: u.status,
        emailVerified: u.emailVerified,
        trustedAuthor: u.trustedAuthor,
        blogsCount: blogCounts.get(u.id) ?? 0,
        joinedAt: u.createdAt,
    }))

    return {
        rows: mappedRows,
        pagination: {
            page: pageNum,
            limit: limitNum,
            totalItems: count,
            totalPages: Math.ceil(count / limitNum) || 1,
        },
        stats: statsBase,
    }
}

/* ---------------- dashboard ---------------- */

const DAY_MS = 24 * 60 * 60 * 1000
const RANGE_DAYS = { "7d": 7, "30d": 30, "90d": 90 }

const utcMidnight = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
const dayLabel = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

// % growth of a running total over the last 30 days; null when there was
// nothing 30 days ago (the stat card hides the badge for null).
const growthPct = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null)

// Total users at the end of each day of the range, oldest first.
const buildUserGrowth = async (range) => {
    const days = RANGE_DAYS[range] ?? 7
    const start = new Date(utcMidnight(new Date()).getTime() - (days - 1) * DAY_MS)

    const [before, perDay] = await Promise.all([countUsersBefore(start), countNewUsersPerDay(start)])

    let total = before
    return Array.from({ length: days }, (_, i) => {
        const date = new Date(start.getTime() + i * DAY_MS)
        const key = date.toISOString().slice(0, 10)
        total += perDay.get(key) ?? 0
        return { label: dayLabel(date), date: key, users: total }
    })
}

// Blogs created in each of the last 6 months, split published / draft.
const buildPublishingActivity = async () => {
    const now = new Date()
    const months = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)))
    const rows = await countBlogsPerMonthAndStatus(months[0])

    return months.map((m) => {
        const key = m.toISOString().slice(0, 7)
        const count = (status) => rows.find((r) => r.month === key && r.status === status)?.count ?? 0
        return {
            label: m.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }),
            published: count("published"),
            draft: count("draft"),
        }
    })
}

const getAdminDashboardData = async ({ growthRange = "7d" }) => {
    const monthAgo = new Date(Date.now() - 30 * DAY_MS)

    const [blogStats, userStats, usersBefore, blogsBefore, userGrowth, publishingActivity, recentBlogs, recentUsers] =
        await Promise.all([
            countBlogsByStatus(),
            countUserStats(),
            countUsersBefore(monthAgo),
            countBlogsBefore(monthAgo),
            buildUserGrowth(growthRange),
            buildPublishingActivity(),
            getAdminBlogsList({ page: 1, limit: 5 }),
            getAdminUsersList({ page: 1, limit: 5 }),
        ])

    return {
        stats: {
            totalUsers: userStats.total,
            usersChange: growthPct(userStats.total, usersBefore),
            totalBlogs: blogStats.total,
            blogsChange: growthPct(blogStats.total, blogsBefore),
            publishedBlogs: blogStats.published,
            draftBlogs: blogStats.draft,
            pendingBlogs: blogStats.pending,
        },
        userGrowth,
        publishingActivity,
        statusDistribution: [
            { status: "Published", count: blogStats.published },
            { status: "Pending", count: blogStats.pending },
            { status: "Draft", count: blogStats.draft },
            { status: "Archived", count: blogStats.archived },
        ].filter((s) => s.count > 0),
        recentBlogs: recentBlogs.rows,
        recentUsers: recentUsers.rows,
    }
}

/* ---------------- actions ---------------- */

const setBlogStatusAsAdmin = async ({ blogId }, { status }) => {
    const blog = await findBlogByPk(blogId)
    if (!blog) throw new ApiError(404, "Blog not found")

    const approving = blog.status === "pending" && status === "published"

    if (blog.status !== status) {
        await updateBlog(blog, { status, publishedAt: status === "published" ? new Date() : null })
        await deleteCache("cache:blogs:*")
    }

    // Moderation setting: an approved post makes its author trusted, so their
    // next posts go live without review.
    if (approving && (await getSettings()).moderation.autoTrustAfterApproval) {
        await updateUser(await findByPkWithAllFields(blog.author), { trustedAuthor: true })
    }
    return { id: blog.id, status }
}

// An admin can't change their own role, suspend or delete themselves:
// it stops the last admin from locking everyone out of this panel.
const findOtherUser = async (adminId, userId) => {
    if (Number(userId) === Number(adminId)) {
        throw new ApiError(400, "You can't do this to your own account")
    }
    const target = await findByPkWithAllFields(userId)
    if (!target) throw new ApiError(404, "User not found")
    return target
}

// Trusted authors publish without review (when approval is required).
const setUserTrust = async (adminId, { userId }, { trusted }) => {
    const target = await findOtherUser(adminId, userId)
    await updateUser(target, { trustedAuthor: trusted })
    return { id: target.id, trusted }
}

const setUserRole = async (adminId, { userId }, { role }) => {
    const target = await findOtherUser(adminId, userId)
    await updateUser(target, { role })
    return { id: target.id, role }
}

const setUserStatus = async (adminId, { userId }, { status }) => {
    const target = await findOtherUser(adminId, userId)
    // Dropping the refresh token ends their session at the next refresh;
    // verifyJWT already rejects a suspended user on every request.
    await updateUser(target, status === "suspended" ? { status, refreshToken: null } : { status })
    return { id: target.id, status }
}

const removeUser = async (adminId, { userId }) => {
    const target = await findOtherUser(adminId, userId)

    const fileKeys = [...(await findCoverKeysByAuthor(target.id)), target.avatarImageKey].filter(Boolean)

    // The database cascades the delete to the user's blogs, likes and blog tags.
    await target.destroy()
    await deleteCache("cache:blogs:*")

    // Same delete-file job the blog delete uses; it takes any storage key.
    await Promise.all(fileKeys.map((key) =>
        delBlogImgQueue.add("del-blog-img-process", { coverImageKey: key }, {
            attempts: 5,
            backoff: { type: "exponential", delay: 5000 },
            removeOnComplete: true,
            removeOnFail: false,
        })
    ))

    return { id: target.id }
}

// Default link-preview picture. Replaces (and deletes) the previous one.
const setShareImage = async (file) => {
    if (!file?.buffer) throw new ApiError(400, "Choose an image to upload")
    const oldKey = (await getSettings()).seo.shareImageKey
    const { key, url } = await uploadToStorage(file, "uploads/site")
    const seo = await saveSection("seo", { shareImageUrl: url, shareImageKey: key })
    deleteFromStorage(oldKey)
    return seo
}

const removeShareImage = async () => {
    const oldKey = (await getSettings()).seo.shareImageKey
    const seo = await saveSection("seo", { shareImageUrl: "", shareImageKey: "" })
    deleteFromStorage(oldKey)
    return seo
}

export {
    setShareImage,
    removeShareImage,
    getAdminBlogsList,
    getAdminUsersList,
    getAdminDashboardData,
    setBlogStatusAsAdmin,
    setUserRole,
    setUserStatus,
    setUserTrust,
    removeUser,
}
