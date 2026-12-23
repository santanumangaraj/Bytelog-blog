/* ---------------------------------------------------------------------------
   Admin data layer.

   Every admin page talks ONLY to this module — never to fixtures or the
   axios instance directly. Functions still without a real backend route are
   left as `async () => null` stubs; apiBridge.js's proxy degrades a
   genuinely-missing function the same way, but these are kept as named
   stubs (rather than deleted) so the exact signature/shape for each one is
   documented right where it'll be implemented, instead of only in
   MISSING.md.

   Every function here calls a real backend route (see the comment on
   each).
--------------------------------------------------------------------------- */
import API from "../../routes/api.js";

// Drops "all"/"" filter values before sending — so the backend only ever
// sees a query param when it should actually filter by it, instead of
// having to special-case the literal string "all" for every filter.
const stripUnfiltered = (params = {}) => {
  const out = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === "all" || value === "" || value == null) continue;
    out[key] = value;
  }
  return out;
};

/* ---------------- dashboard ---------------- */

// GET /api/v2/admin/dashboard?growthRange=7d|30d|90d
// -> { stats, userGrowth, publishingActivity, statusDistribution, recentBlogs, recentUsers }
export const getAdminDashboard = async ({ growthRange } = {}) =>
  (await API.get("/admin/dashboard", { params: { growthRange } })).data.data;

/* ---------------- blogs ---------------- */

/**
 * Backend contract to build:
 *   GET /api/v2/admin/blogs?page&limit&query&status&author&sort
 *   Auth: verifyJWT, verifyAdmin (backend/middlewares/auth.middleware.js)
 *   - status/author only present when filtering (not "all")
 *   - status: "published" | "draft" | "archived"
 *   - sort: "newest" | "oldest"
 * Response body (ApiResponse.data):
 *   {
 *     rows: [{ id, title, slug, author, status, views, likes, coverImageUrl, createdAt }],
 *     pagination: { page, limit, totalItems, totalPages },
 *     stats: { total, published, draft, archived },
 *     authors: [string],   // distinct author display names, for the filter dropdown
 *   }
 */
export const getAdminBlogs = async (params = {}) =>
  (await API.get("/admin/blogs", { params: stripUnfiltered(params) })).data.data;

// Admin can change any blog's status (the public route is author-only).
export const updateAdminBlogStatus = async (id, status) =>
  (await API.patch(`/admin/blogs/${id}/status`, { status })).data.data;

// The public delete route already lets an admin delete any blog.
export const deleteAdminBlog = async (id) =>
  (await API.delete(`/blogs/delete-blog/${id}`)).data.data;

/* ---------------- users ---------------- */

/**
 * Backend contract to build:
 *   GET /api/v2/admin/users?page&limit&query&role&status&sort
 *   Auth: verifyJWT, verifyAdmin
 *   - role/status only present when filtering (not "all")
 *   - role: "ADMIN" | "READER"   status: "active" | "suspended"
 *   - "status" has no backend column yet (see MISSING.md / user model) —
 *     either add one, or omit `status`/`suspended` from the response until
 *     it exists; AdminStatusBadge and the Users page tolerate a missing value.
 * Response body (ApiResponse.data):
 *   {
 *     rows: [{ id, name, email, avatarUrl, role, status, blogsCount, joinedAt }],
 *     pagination: { page, limit, totalItems, totalPages },
 *     stats: { total, admins, active, suspended },
 *   }
 */
export const getAdminUsers = async (params = {}) =>
  (await API.get("/admin/users", { params: stripUnfiltered(params) })).data.data;

// Role/status/delete refuse the admin's own account (400), so the last
// admin can't lock everyone out.
export const updateAdminUserRole = async (id, role) =>
  (await API.patch(`/admin/users/${id}/role`, { role })).data.data;

export const updateAdminUserStatus = async (id, status) =>
  (await API.patch(`/admin/users/${id}/status`, { status })).data.data;

// Trusted authors skip review when approval for new authors is on.
export const updateAdminUserTrust = async (id, trusted) =>
  (await API.patch(`/admin/users/${id}/trust`, { trusted })).data.data;

// Also deletes their blogs, likes and stored images.
export const deleteAdminUser = async (id) =>
  (await API.delete(`/admin/users/${id}`)).data.data;

/* ---------------- tags ---------------- */

// GET /api/v2/admin/tags -> [{ id, name, slug, blogCount }]
export const getAdminTags = async () => (await API.get("/admin/tags")).data.data;

// tags: [{ name, group }]. Adds the ones that don't exist yet -> { created, skipped }
export const addAdminTags = async (tags) => (await API.post("/admin/tags", { tags })).data.data;

// changes: { name?, group?, featured? }. The tag's link (slug) never changes.
export const updateAdminTag = async (id, changes) => (await API.patch(`/admin/tags/${id}`, changes)).data.data;

// moveTo: another tag id to give its posts first (optional).
export const deleteAdminTag = async (id, moveTo) =>
  (await API.delete(`/admin/tags/${id}`, { params: moveTo ? { moveTo } : {} })).data.data;

// Writers asking for a tag that does not exist yet (pending only).
export const getAdminTagRequests = async () => (await API.get("/admin/tag-requests")).data.data;

// action: "approve" (creates the tag in `group`) or "reject".
export const reviewTagRequest = async (id, action, group) =>
  (await API.patch(`/admin/tag-requests/${id}`, group === undefined ? { action } : { action, group })).data.data;

/* ---------------- reports ---------------- */

// GET /api/v2/admin/reports?page&limit&status -> { rows, pagination, counts }
export const getAdminReports = async (params = {}) =>
  (await API.get("/admin/reports", { params: stripUnfiltered(params) })).data.data;

// status: "pending" | "resolved" | "dismissed"
export const updateAdminReportStatus = async (id, status) =>
  (await API.patch(`/admin/reports/${id}/status`, { status })).data.data;

/* ---------------- settings / profile ---------------- */

// GET /api/v2/admin/settings -> { general, security, moderation, notifications }
// Default link-preview picture (SEO & sharing card).
export const uploadShareImage = async (file) => {
  const data = new FormData();
  data.append("image", file);
  return (await API.post("/admin/settings/seo/share-image", data)).data.data;
};

export const deleteShareImage = async () =>
  (await API.delete("/admin/settings/seo/share-image")).data.data;

export const getAdminSettings = async () => (await API.get("/admin/settings")).data.data;

// PATCH /api/v2/admin/settings/:section, one section per save button.
export const updateAdminSettings = async (section, values) =>
  (await API.patch(`/admin/settings/${section}`, values)).data.data;

// The logged-in admin, from the normal current-user route.
// -> { id, fullName, username, email, role, status, avatarImageUrl, createdAt }
export const getAdminProfile = async () =>
  (await API.get("/users/current-user")).data.data;
