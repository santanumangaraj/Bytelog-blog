import { Op } from "sequelize";
import db from "../models/index.js";

const User = db.user;
const Blog = db.blog;
const Like = db.like;

const countBlogsByStatus = async () => {
    const [total, published, draft, archived, pending] = await Promise.all([
        Blog.count(),
        Blog.count({ where: { status: "published" } }),
        Blog.count({ where: { status: "draft" } }),
        Blog.count({ where: { status: "archived" } }),
        Blog.count({ where: { status: "pending" } }),
    ])
    return { total, published, draft, archived, pending }
}

// Two simple, self-contained queries (distinct author ids, then those
// users' names) rather than one combined GROUP BY — same "resolve ids
// first, then fetch records" idiom already used for related blogs
// (tags.repository.js#findRelatedBlogIds), avoids guessing what alias
// Sequelize would generate for a raw correlated subquery.
const findDistinctAuthorNames = async () => {
    const rows = await Blog.findAll({
        attributes: [[db.sequelize.fn("DISTINCT", db.sequelize.col("author")), "author"]],
        raw: true,
    })

    const authorIds = rows.map((r) => r.author).filter(Boolean)
    if (!authorIds.length) return []

    const authors = await User.findAll({
        where: { id: authorIds },
        attributes: ["fullName"],
        order: [["fullName", "ASC"]],
        raw: true,
    })
    return authors.map((a) => a.fullName)
}

const findAndCountAllUsers = async ({ where, order, offset, limit }) => {
    return await User.findAndCountAll({ where, order, offset, limit })
}

const countBlogsPerAuthor = async (userIds) => {
    if (!userIds.length) return new Map()

    const rows = await Blog.findAll({
        where: { author: userIds },
        attributes: ["author", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "count"]],
        group: ["author"],
        raw: true,
    })
    return new Map(rows.map((r) => [r.author, Number(r.count)]))
}

const countLikesPerBlog = async (blogIds) => {
    if (!blogIds.length) return new Map()

    const rows = await Like.findAll({
        where: { blogId: blogIds },
        attributes: ["blogId", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "count"]],
        group: ["blogId"],
        raw: true,
    })
    return new Map(rows.map((r) => [r.blogId, Number(r.count)]))
}

const countUserStats = async () => {
    const [total, admins, suspended] = await Promise.all([
        User.count(),
        User.count({ where: { role: "ADMIN" } }),
        User.count({ where: { status: "suspended" } }),
    ])
    return { total, admins, active: total - suspended, suspended }
}

const countUsersBefore = (date) => User.count({ where: { createdAt: { [Op.lt]: date } } })
const countBlogsBefore = (date) => Blog.count({ where: { createdAt: { [Op.lt]: date } } })

// New sign-ups per day since `since`, as a Map "YYYY-MM-DD" -> count.
// DATE_FORMAT returns a plain string (DATE() would come back as a JS Date).
const countNewUsersPerDay = async (since) => {
    const day = db.sequelize.fn("DATE_FORMAT", db.sequelize.col("createdAt"), "%Y-%m-%d")
    const rows = await User.findAll({
        where: { createdAt: { [Op.gte]: since } },
        attributes: [[day, "day"], [db.sequelize.fn("COUNT", db.sequelize.col("id")), "count"]],
        group: [day],
        raw: true,
    })
    return new Map(rows.map((r) => [r.day, Number(r.count)]))
}

// Blogs created per month and status since `since`: [{ month: "YYYY-MM", status, count }].
const countBlogsPerMonthAndStatus = async (since) => {
    const month = db.sequelize.fn("DATE_FORMAT", db.sequelize.col("createdAt"), "%Y-%m")
    const rows = await Blog.findAll({
        where: { createdAt: { [Op.gte]: since } },
        attributes: [[month, "month"], "status", [db.sequelize.fn("COUNT", db.sequelize.col("id")), "count"]],
        group: [month, "status"],
        raw: true,
    })
    return rows.map((r) => ({ month: r.month, status: r.status, count: Number(r.count) }))
}

// Every cover key a user's blogs hold, soft-deleted ones too, so their
// files can be removed from storage when the user is deleted.
const findCoverKeysByAuthor = async (userId) => {
    const rows = await Blog.findAll({
        where: { author: userId },
        attributes: ["coverImageKey"],
        paranoid: false,
        raw: true,
    })
    return rows.map((r) => r.coverImageKey).filter(Boolean)
}

export {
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
}
