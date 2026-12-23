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
        // Unverified users can save drafts but not publish.
        requireEmailVerification: false,
        // How long you stay signed in without using the site (the refresh
        // token's lifetime; each visit renews it). 10080 = 7 days.
        sessionTimeoutMinutes: 10080,
        maxLoginAttempts: Number(process.env.LOGIN_MAX_FAILED_ATTEMPTS) || 5,
    },
    moderation: {
        // Posts from authors who aren't trusted wait in "pending" for an admin.
        requireApprovalForNewAuthors: false,
        // An approved post makes its author trusted (later posts go live directly).
        autoTrustAfterApproval: true,
        // Pending reports on one blog before it's hidden (archived). 0 = off.
        autoHideAfterReports: 0,
    },
    seo: {
        // Link-preview picture for pages without a cover (set by its own
        // upload route, not by the section save).
        shareImageUrl: "",
        shareImageKey: "",
        // The code Google Search Console gives you to prove you own the site.
        googleVerification: "",
        twitterHandle: "",
    },
    contact: {
        contactEmail: "",
        // One line across the top of every page. Empty = hidden.
        announcement: "",
    },
}

const SECTION_SCHEMAS = {
    general: Joi.object({
        siteName: Joi.string().trim().min(1).max(60).required(),
        siteDescription: Joi.string().trim().max(300).allow("").required(),
        maintenanceMode: Joi.boolean().required(),
    }),
    security: Joi.object({
        requireEmailVerification: Joi.boolean().required(),
        sessionTimeoutMinutes: Joi.number().integer().min(15).max(43200).required(), // 15 min .. 30 days
        maxLoginAttempts: Joi.number().integer().min(3).max(20).required(),
    }),
    moderation: Joi.object({
        requireApprovalForNewAuthors: Joi.boolean().required(),
        autoTrustAfterApproval: Joi.boolean().required(),
        autoHideAfterReports: Joi.number().integer().min(0).max(100).required(),
    }),
    seo: Joi.object({
        googleVerification: Joi.string().trim().max(100).pattern(/^[A-Za-z0-9_-]*$/).allow("").required()
            .messages({ "string.pattern.base": "Paste only the code from Google Search Console, not the whole tag" }),
        twitterHandle: Joi.string().trim().pattern(/^@?[A-Za-z0-9_]{1,15}$/).allow("").required()
            .messages({ "string.pattern.base": "An X handle is up to 15 letters, numbers or _" }),
    }),
    contact: Joi.object({
        contactEmail: Joi.string().trim().email({ minDomainSegments: 2 }).allow("").required(),
        announcement: Joi.string().trim().max(160).allow("").required(),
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

    return await saveSection(section, value)
}

// Keeps keys the section save doesn't own (the share image's url and key).
const saveSection = async (section, values) => {
    const current = (await getSettings())[section]
    await Setting.upsert({ section, value: { ...current, ...values } })
    cache = null
    return (await getSettings())[section]
}

// What the public site needs. Never the storage key.
const getPublicSettings = async () => {
    const { general, seo, contact } = await getSettings()
    return {
        ...general,
        shareImageUrl: seo.shareImageUrl,
        googleVerification: seo.googleVerification,
        twitterHandle: seo.twitterHandle ? "@" + seo.twitterHandle.replace(/^@/, "") : "",
        contactEmail: contact.contactEmail,
        announcement: contact.announcement,
    }
}

export { getSettings, updateSettingsSection, saveSection, getPublicSettings, DEFAULTS as SETTINGS_DEFAULTS }
