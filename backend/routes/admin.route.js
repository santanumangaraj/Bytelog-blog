import { Router } from "express"
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js"
import { doValidate } from "../middlewares/validate.middleware.js"
import { changeBlogStatus, changeReportStatus, changeUserRole, changeUserStatus, deleteUser, fetchedAdminBlogs, fetchedAdminDashboard, fetchedAdminReports, fetchedAdminSettings, fetchedAdminUsers, saveSettingsSection } from "../controllers/admin.controller.js"
import { getAdminBlogsSchema, getAdminDashboardSchema, getAdminUsersSchema, setUserRoleSchema, setUserStatusSchema, userIdParamSchema } from "../validations/admin.validation.js"
import { getBlogByIdSchema, toggleStatusBodySchema } from "../validations/blog.validation.js"
import { getAdminReportsSchema, reportIdParamSchema, setReportStatusSchema, settingsSectionParamSchema } from "../validations/report.validation.js"
const router = Router()

// Every route here is admin-only.
router.use(verifyJWT, verifyAdmin)

router.get("/dashboard", doValidate(getAdminDashboardSchema, "query"), fetchedAdminDashboard)

router.get("/blogs", doValidate(getAdminBlogsSchema, "query"), fetchedAdminBlogs)
router.patch("/blogs/:blogId/status", doValidate(getBlogByIdSchema, "params"), doValidate(toggleStatusBodySchema), changeBlogStatus)

router.get("/users", doValidate(getAdminUsersSchema, "query"), fetchedAdminUsers)
router.patch("/users/:userId/role", doValidate(userIdParamSchema, "params"), doValidate(setUserRoleSchema), changeUserRole)
router.patch("/users/:userId/status", doValidate(userIdParamSchema, "params"), doValidate(setUserStatusSchema), changeUserStatus)
router.delete("/users/:userId", doValidate(userIdParamSchema, "params"), deleteUser)

router.get("/reports", doValidate(getAdminReportsSchema, "query"), fetchedAdminReports)
router.patch("/reports/:reportId/status", doValidate(reportIdParamSchema, "params"), doValidate(setReportStatusSchema), changeReportStatus)

router.get("/settings", fetchedAdminSettings)
// Body is checked per section in settings.service.js.
router.patch("/settings/:section", doValidate(settingsSectionParamSchema, "params"), saveSettingsSection)

export default router
