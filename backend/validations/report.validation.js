import Joi from "joi";

const createReportSchema = Joi.object({
    targetType: Joi.string().valid("blog", "user").required(),
    targetId: Joi.number().integer().positive().required(),
    reason: Joi.string().valid("spam", "harassment", "inappropriate", "misinformation", "copyright", "other").required(),
    details: Joi.string().trim().max(1000).allow("").optional(),
});

const getAdminReportsSchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(8),
    status: Joi.string().valid("all", "pending", "resolved", "dismissed").default("all"),
});

const reportIdParamSchema = Joi.object({
    reportId: Joi.number().integer().positive().required(),
});

const setReportStatusSchema = Joi.object({
    status: Joi.string().valid("pending", "resolved", "dismissed").required(),
});

const settingsSectionParamSchema = Joi.object({
    section: Joi.string().valid("general", "security", "moderation", "seo", "contact").required(),
});

export {
    createReportSchema,
    getAdminReportsSchema,
    reportIdParamSchema,
    setReportStatusSchema,
    settingsSectionParamSchema,
};
