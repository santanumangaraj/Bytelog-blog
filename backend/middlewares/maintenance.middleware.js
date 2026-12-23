import jwt from "jsonwebtoken"
import { getSettings } from "../services/settings.service.js"

// Login, refresh and logout stay open so an admin can sign in and switch
// maintenance mode off again. Paths are relative to /api/v2, where this is mounted.
const ALWAYS_OPEN = ["/users/login", "/users/refresh-token", "/users/logout", "/users/verify-email"]

const isAdminRequest = (req) => {
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")
    if (!token) return false
    try {
        return jwt.verify(token, process.env.JWT_ACCESS_SECRET).role === "ADMIN"
    } catch {
        return false
    }
}

// Admin "maintenance mode": the site stays readable (the frontend shows a
// maintenance page), but nobody except admins can change anything.
export const maintenanceGuard = async (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method) || ALWAYS_OPEN.includes(req.path)) return next()

    let maintenanceMode = false
    try {
        maintenanceMode = (await getSettings()).general.maintenanceMode
    } catch (error) {
        // Settings unreadable: don't lock the site because of it.
        console.error("Maintenance check failed:", error.message)
    }

    if (maintenanceMode && !isAdminRequest(req)) {
        return res.status(503).json({
            success: false,
            message: "ByteLog is down for maintenance. Please try again soon.",
            errors: [],
        })
    }
    next()
}
