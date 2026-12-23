import { Router } from "express"
import { verifyJWT, verifyAdmin } from "../middlewares/auth.middleware.js"
import { doValidate } from "../middlewares/validate.middleware.js"
import { changeBlogStatus, changeUserRole, changeUserStatus, deleteUser, fetchedAdminBlogs, fetchedAdminDashboard, fetchedAdminUsers } from "../controllers/admin.controller.js"
import { getAdminBlogsSchema, getAdminDashboardSchema, getAdminUsersSchema, setUserRoleSchema, setUserStatusSchema, userIdParamSchema } from "../validations/admin.validation.js"
import { getBlogByIdSchema, toggleStatusBodySchema } from "../validations/blog.validation.js"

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

export default router
