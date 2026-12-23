import { Router } from "express"
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js"
import { doValidate } from "../middlewares/validate.middleware.js"
import { uploadAvatar } from "../middlewares/multer.middleware.js"
import { fetchedAdminTags, createTags, fetchedTagRequests, reviewTagRequestAsAdmin, updateTag, removeTag, deleteShareImage, uploadShareImage, changeBlogStatus, changeReportStatus, changeUserRole, changeUserStatus, changeUserTrust, deleteUser, fetchedAdminBlogs, fetchedAdminDashboard, fetchedAdminReports, fetchedAdminSettings, fetchedAdminUsers, saveSettingsSection } from "../controllers/admin.controller.js"
import { addTagsSchema, updateTagSchema, tagRequestIdParamSchema, reviewTagRequestSchema, tagIdParamSchema, deleteTagQuerySchema, getAdminBlogsSchema, getAdminDashboardSchema, getAdminUsersSchema, setUserRoleSchema, setUserStatusSchema, setUserTrustSchema, userIdParamSchema } from "../validations/admin.validation.js"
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
router.patch("/users/:userId/trust", doValidate(userIdParamSchema, "params"), doValidate(setUserTrustSchema), changeUserTrust)
router.delete("/users/:userId", doValidate(userIdParamSchema, "params"), deleteUser)

router.get("/reports", doValidate(getAdminReportsSchema, "query"), fetchedAdminReports)
router.patch("/reports/:reportId/status", doValidate(reportIdParamSchema, "params"), doValidate(setReportStatusSchema), changeReportStatus)

router.get("/tag-requests", fetchedTagRequests)
router.patch("/tag-requests/:requestId", doValidate(tagRequestIdParamSchema, "params"), doValidate(reviewTagRequestSchema), reviewTagRequestAsAdmin)
router.get("/tags", fetchedAdminTags)
router.post("/tags", doValidate(addTagsSchema), createTags)
router.patch("/tags/:tagId", doValidate(tagIdParamSchema, "params"), doValidate(updateTagSchema), updateTag)
router.delete("/tags/:tagId", doValidate(tagIdParamSchema, "params"), doValidate(deleteTagQuerySchema, "query"), removeTag)

router.get("/settings", fetchedAdminSettings)
// Same 5 MB image-only upload rules as avatars.
router.post("/settings/seo/share-image", uploadAvatar.single("image"), uploadShareImage)
router.delete("/settings/seo/share-image", deleteShareImage)
// Body is checked per section in settings.service.js.
router.patch("/settings/:section", doValidate(settingsSectionParamSchema, "params"), saveSettingsSection)

export default router
