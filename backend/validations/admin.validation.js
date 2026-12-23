import Joi from "joi";

const getAdminBlogsSchema = Joi.object({
    page: Joi.number()
        .integer()
        .min(1)
        .default(1),

    limit: Joi.number()
        .integer()
        .min(1)
        .max(50)
        .default(8),

    query: Joi.string()
        .trim()
        .allow("")
        .optional(),

    status: Joi.string()
        .trim()
        .valid("all", "published", "pending", "draft", "archived")
        .default("all"),

    author: Joi.string()
        .trim()
        .allow("all", "")
        .default("all"),

    sort: Joi.string()
        .trim()
        .valid("newest", "oldest")
        .default("newest"),
})

const getAdminUsersSchema = Joi.object({
    page: Joi.number()
        .integer()
        .min(1)
        .default(1),

    limit: Joi.number()
        .integer()
        .min(1)
        .max(50)
        .default(8),

    query: Joi.string()
        .trim()
        .allow("")
        .optional(),

    role: Joi.string()
        .trim()
        .valid("all", "ADMIN", "READER")
        .default("all"),

    status: Joi.string()
        .trim()
        .valid("all", "active", "suspended")
        .default("all"),

    sort: Joi.string()
        .trim()
        .valid("newest", "oldest")
        .default("newest"),
})

const getAdminDashboardSchema = Joi.object({
    growthRange: Joi.string().valid("7d", "30d", "90d").default("7d"),
})

const userIdParamSchema = Joi.object({
    userId: Joi.number().integer().positive().required(),
})

const setUserRoleSchema = Joi.object({
    role: Joi.string().valid("ADMIN", "READER").required(),
})

const setUserStatusSchema = Joi.object({
    status: Joi.string().valid("active", "suspended").required(),
})

const setUserTrustSchema = Joi.object({
    trusted: Joi.boolean().required(),
})

const tagName = Joi.string().trim().min(2).max(30)

const tagGroup = Joi.string().valid("tech", "learning", "life", "ideas").allow(null)

const addTagsSchema = Joi.object({
    tags: Joi.array()
        .items(Joi.object({ name: tagName.required(), group: tagGroup.optional() }))
        .min(1).max(60).required(),
})

const updateTagSchema = Joi.object({
    name: tagName.optional(),
    group: tagGroup.optional(),
    featured: Joi.boolean().optional(),
}).or("name", "group", "featured")

const tagRequestSchema = Joi.object({ name: tagName.required(), group: tagGroup.optional() })

const tagRequestIdParamSchema = Joi.object({
    requestId: Joi.number().integer().positive().required(),
})

const reviewTagRequestSchema = Joi.object({
    action: Joi.string().valid("approve", "reject").required(),
    group: tagGroup.optional(),
})

const tagIdParamSchema = Joi.object({
    tagId: Joi.number().integer().positive().required(),
})

const deleteTagQuerySchema = Joi.object({
    moveTo: Joi.number().integer().positive().optional(),
})

export {
    addTagsSchema,
    updateTagSchema,
    tagIdParamSchema,
    deleteTagQuerySchema,
    tagRequestSchema,
    tagRequestIdParamSchema,
    reviewTagRequestSchema,
    setUserTrustSchema,
    getAdminBlogsSchema,
    getAdminUsersSchema,
    getAdminDashboardSchema,
    userIdParamSchema,
    setUserRoleSchema,
    setUserStatusSchema,
}
