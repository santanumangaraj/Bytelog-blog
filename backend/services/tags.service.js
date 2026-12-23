import { ApiError } from "../utils/ApiError.js"
import db from "../models/index.js"
import { createTag, findAllTags, findOneTag, findTagByPk, findTagsBySlugs } from "../repository/tags.repository.js"
import { createUniqueTagSlug } from "../utils/slug.utils.js"
import { cacheAside } from "../cache/cacheAside.js"
import { cacheKey } from "../cache/cacheKey.js"
import { deleteCache } from "./redisCache.js"

const MAX_TAGS_PER_BLOG = 5
const MAX_FEATURED = 6
const MAX_OPEN_REQUESTS = 3

// Tags are a fixed, admin-curated list (see seeders/seedTags.js) — users
// pick from what already exists, they can never create a tag by typing one
// in. This just trims/lowercases/dedupes the incoming slugs and enforces
// the per-blog cap; whether each slug actually exists is checked in
// attachTagsToBlog against the DB. Returns undefined when `tags` itself
// wasn't provided, so callers can tell "no change requested" apart from
// "clear all tags" (an empty array).
const normalizeTagSlugs = (tags) => {
    if (tags === undefined) return undefined

    if (!Array.isArray(tags)) {
        throw new ApiError(400, "Tags must be an array of tag slugs")
    }

    const seen = new Set()
    const normalized = []

    for (const raw of tags) {
        if (typeof raw !== "string") continue

        const slug = raw.trim().toLowerCase()

        if (!slug || seen.has(slug)) continue

        seen.add(slug)
        normalized.push(slug)
    }

    if (normalized.length > MAX_TAGS_PER_BLOG) {
        throw new ApiError(400, `A blog can have at most ${MAX_TAGS_PER_BLOG} tags`)
    }

    return normalized
}

const attachTagsToBlog = async (blog, tagSlugs) => {
    const normalized = normalizeTagSlugs(tagSlugs)
    if (normalized === undefined) return

    if (normalized.length === 0) {
        await blog.setTags([])
        return
    }

    const tagRecords = await findTagsBySlugs(normalized)

    if (tagRecords.length !== normalized.length) {
        const foundSlugs = new Set(tagRecords.map((t) => t.slug))
        const unknown = normalized.filter((slug) => !foundSlugs.has(slug))
        throw new ApiError(400, `Unknown tag(s): ${unknown.join(", ")}`)
    }

    await blog.setTags(tagRecords)
    await deleteCache(cacheKey.getAllTags())
}

const getAllTags = async () => {
    return await cacheAside({
        key: cacheKey.getAllTags(),
        ttl: 60 * 10,
        loader: async () => await findAllTags(),
    })
}

// ---- Admin tag management ----

const clearTagCaches = async () => {
    await deleteCache(cacheKey.getAllTags())
    await deleteCache("cache:blogs:*")
}

// Adds every tag whose name doesn't exist yet (MySQL compares names without
// case, so "react" and "React" count as the same tag). items: [{ name, group }]
const addTags = async (items) => {
    const created = []
    const skipped = []
    const seen = new Set()
    for (const item of items) {
        const name = item.name.trim()
        if (seen.has(name.toLowerCase())) continue
        seen.add(name.toLowerCase())
        if (await findOneTag({ name })) {
            skipped.push(name)
            continue
        }
        const tag = await createTag({ name, groupName: item.group ?? null, slug: await createUniqueTagSlug(name) })
        created.push(tag)
    }
    if (created.length) await clearTagCaches()
    return { created, skipped }
}

// Renames, regroups and/or (un)features. The slug (and so every link) never changes.
const updateTag = async ({ tagId }, { name, group, featured }) => {
    const tag = await findTagByPk(tagId)
    if (!tag) throw new ApiError(404, "Tag not found")
    const changes = {}
    if (name !== undefined) {
        const clean = name.trim()
        const other = await findOneTag({ name: clean })
        if (other && other.id !== tag.id) throw new ApiError(409, "A tag with that name already exists")
        changes.name = clean
    }
    if (group !== undefined) changes.groupName = group
    if (featured !== undefined) {
        if (featured && !tag.featured && (await db.tags.count({ where: { featured: true } })) >= MAX_FEATURED) {
            throw new ApiError(400, `You can feature up to ${MAX_FEATURED} tags. Unfeature one first.`)
        }
        changes.featured = featured
    }
    await tag.update(changes)
    await clearTagCaches()
    return tag
}

// Removes a tag from every post, optionally giving those posts another tag first.
const deleteTag = async ({ tagId }, { moveTo } = {}) => {
    const tag = await findTagByPk(tagId, { include: [{ association: "blogs", attributes: ["id"], through: { attributes: [] } }] })
    if (!tag) throw new ApiError(404, "Tag not found")

    let target = null
    if (moveTo) {
        if (Number(moveTo) === tag.id) throw new ApiError(400, "Choose a different tag to move posts to")
        target = await findTagByPk(moveTo)
        if (!target) throw new ApiError(404, "The tag to move posts to doesn't exist")
    }

    const moved = tag.blogs.length
    await db.sequelize.transaction(async (transaction) => {
        if (target && moved) await target.addBlogs(tag.blogs, { transaction })
        await tag.setBlogs([], { transaction })
        await tag.destroy({ transaction })
    })
    await clearTagCaches()
    return { id: tag.id, postsAffected: moved, movedTo: target ? target.name : null }
}

// ---- Writers asking for a new tag ----

const requestTag = async (user, { name, group }) => {
    const clean = name.trim()
    if (await findOneTag({ name: clean })) throw new ApiError(409, "That tag already exists. Pick it from the list.")
    if (await db.tagRequest.findOne({ where: { name: clean, status: "pending" } })) {
        throw new ApiError(409, "Someone already asked for this tag. It's waiting for review.")
    }
    const open = await db.tagRequest.count({ where: { requestedBy: user.id, status: "pending" } })
    if (open >= MAX_OPEN_REQUESTS) {
        throw new ApiError(429, `You already have ${MAX_OPEN_REQUESTS} tag requests waiting. Try again once they're reviewed.`)
    }
    const request = await db.tagRequest.create({ name: clean, groupName: group ?? null, requestedBy: user.id })
    return { id: request.id, name: request.name, status: request.status }
}

const getTagRequests = async () => {
    return await db.tagRequest.findAll({
        where: { status: "pending" },
        include: [{ model: db.user, as: "requester", attributes: ["id", "username", "fullName"] }],
        order: [["createdAt", "ASC"]],
    })
}

// approve: creates the tag (in `group`, or the group the writer suggested); reject: just closes it.
const reviewTagRequest = async (admin, { requestId }, { action, group }) => {
    const request = await db.tagRequest.findOne({ where: { id: requestId, status: "pending" } })
    if (!request) throw new ApiError(404, "Request not found or already reviewed")
    let tag = null
    if (action === "approve") {
        const { created } = await addTags([{ name: request.name, group: group !== undefined ? group : request.groupName }])
        tag = created[0] ?? (await findOneTag({ name: request.name }))
    }
    await request.update({ status: action === "approve" ? "approved" : "rejected", reviewedBy: admin.id, reviewedAt: new Date() })
    return { id: request.id, status: request.status, tag }
}

export {
    requestTag,
    getTagRequests,
    reviewTagRequest,
    addTags,
    updateTag,
    deleteTag,
    normalizeTagSlugs,
    attachTagsToBlog,
    getAllTags
}
