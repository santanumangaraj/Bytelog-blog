import Joi from "joi"
import db from "../models/index.js"
import { ApiError } from "../utils/ApiError.js"

const Setting = db.setting

// Used for any section (or key) that has never been saved.
const DEFAULTS = {
    general: {
        siteName: "ByteLog",
        siteDescription: "Articles on web development, backend engineering and tech.",
        maintenanceMode: false,
    },
    security: {
        // How long you stay signed in without using the site (the refresh
        // token's lifetime; each visit renews it). 10080 = 7 days.
        sessionTimeoutMinutes: 10080,
        maxLoginAttempts: Number(process.env.LOGIN_MAX_FAILED_ATTEMPTS) || 5,
    },
    moderation: {
        // Pending reports on one blog before it's hidden (archived). 0 = off.
        autoHideAfterReports: 0,
    },
    notifications: {
        emailOnNewReport: false,
        emailOnNewUser: false,
    },
}

const SECTION_SCHEMAS = {
    general: Joi.object({
        siteName: Joi.string().trim().min(1).max(60).required(),
        siteDescription: Joi.string().trim().max(300).allow("").required(),
        maintenanceMode: Joi.boolean().required(),
    }),
    security: Joi.object({
        sessionTimeoutMinutes: Joi.number().integer().min(15).max(43200).required(), // 15 min .. 30 days
        maxLoginAttempts: Joi.number().integer().min(3).max(20).required(),
    }),
    moderation: Joi.object({
        autoHideAfterReports: Joi.number().integer().min(0).max(100).required(),
    }),
    notifications: Joi.object({
        emailOnNewReport: Joi.boolean().required(),
        emailOnNewUser: Joi.boolean().required(),
    }),
}

// ponytail: per-process cache, so another process (a second API instance)
// sees a change up to 30s late. Move it to Redis if that ever matters.
const CACHE_MS = 30 * 1000
let cache = null
let cacheAt = 0

const getSettings = async () => {
    if (cache && Date.now() - cacheAt < CACHE_MS) return cache

    const rows = await Setting.findAll({ raw: true })
    const saved = Object.fromEntries(rows.map((r) => [r.section, typeof r.value === "string" ? JSON.parse(r.value) : r.value]))

    cache = Object.fromEntries(
        Object.entries(DEFAULTS).map(([section, defaults]) => [section, { ...defaults, ...(saved[section] ?? {}) }])
    )
    cacheAt = Date.now()
    return cache
}

const updateSettingsSection = async (section, values) => {
    const schema = SECTION_SCHEMAS[section]
    if (!schema) throw new ApiError(404, "Unknown settings section")

    const { error, value } = schema.validate(values, { stripUnknown: true })
    if (error) throw new ApiError(400, error.details[0].message)

    await Setting.upsert({ section, value })
    cache = null
    return (await getSettings())[section]
}

// What the public site needs: name, description, maintenance flag.
const getPublicSettings = async () => (await getSettings()).general

export { getSettings, updateSettingsSection, getPublicSettings, DEFAULTS as SETTINGS_DEFAULTS }
