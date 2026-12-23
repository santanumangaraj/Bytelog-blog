import db from "../models/index.js";

const Report = db.report;
const User = db.user;
const Blog = db.blog;

const createReport = (data) => Report.create(data)

const findReportByPk = (id) => Report.findByPk(id)

const countPendingReportsFor = (targetType, targetId) =>
    Report.count({ where: { targetType, targetId, status: "pending" } })

const findAndCountReports = ({ where, offset, limit }) =>
    Report.findAndCountAll({
        where,
        order: [["createdAt", "DESC"]],
        offset,
        limit,
        include: [{ association: "reporter", attributes: ["id", "fullName", "username"] }],
    })

const countReportsByStatus = async () => {
    const rows = await Report.findAll({
        attributes: ["status", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "count"]],
        group: ["status"],
        raw: true,
    })
    const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.count)]))
    const pending = by.pending ?? 0, resolved = by.resolved ?? 0, dismissed = by.dismissed ?? 0
    return { all: pending + resolved + dismissed, pending, resolved, dismissed }
}

// Titles for the reported things; soft-deleted blogs included so the
// admin still sees what was reported.
const findBlogsForReports = (ids) =>
    ids.length ? Blog.findAll({ where: { id: ids }, attributes: ["id", "title", "slug", "status"], paranoid: false, raw: true }) : []

const findUsersForReports = (ids) =>
    ids.length ? User.findAll({ where: { id: ids }, attributes: ["id", "fullName", "username"], raw: true }) : []

const findActiveAdminEmails = async () => {
    const admins = await User.findAll({ where: { role: "ADMIN", status: "active" }, attributes: ["email"], raw: true })
    return admins.map((a) => a.email)
}

export {
    createReport,
    findReportByPk,
    countPendingReportsFor,
    findAndCountReports,
    countReportsByStatus,
    findBlogsForReports,
    findUsersForReports,
    findActiveAdminEmails,
}
