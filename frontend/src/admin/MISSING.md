# Admin Panel — contracts & what's still a stub

This documents exactly what `src/admin/` assumes so wiring it to the real
ByteLog backend is a mechanical swap, not a re-read of every page.

## Architecture

```
Admin Page  →  src/admin/data/apiBridge.js  →  src/admin/data/adminApi.js  →  (future) backend API
```

**There is no mock data anywhere in this panel.** Most of `adminApi.js` is
still stub functions that return `null`; `getAdminBlogs`/`getAdminUsers` are
wired to real (not-yet-existing) backend routes — see "Current state" below
for exactly which is which. Either way, every admin page shows its loading
state briefly, then its real empty/error state, honestly reflecting "not
connected yet" rather than displaying fabricated numbers. Pages call through
`api.<fnName>(...)` from `apiBridge.js`, which:
- resolves `adminApi.js`'s exports (named or default, doesn't matter),
- degrades to the same `null` result (with a console warning) if a function
  is missing entirely, instead of throwing and crashing a page — so a stub
  returning `null` and a function that doesn't exist yet behave identically,
- exposes `unwrap()`, `listOf()`, `paginationOf()` helpers so pages don't
  care whether a response is `{ data: {...} }`-wrapped or bare, once real
  data starts flowing.

**To connect the real backend:** replace the body of each stub in
`adminApi.js` with a real `API.get/post/patch/delete(...)` call (the
project's existing `axios` instance is `src/routes/api.js`'s `API` export) —
each stub's comment already states its expected param/return shape, matching
the contracts below. Nothing in any page needs to change as long as the
shapes hold.

## Authentication

`src/admin/auth/useAdminAuth.js` is wired to the project's real
`AuthContext` (`src/context/AuthContext.jsx`) — `isAdmin` is
`user?.role === "ADMIN"`. `ADMIN_AUTH_BYPASS` is `false`; the gate in
`AdminRoute.jsx` is live: unauthenticated → `/login`, authenticated
non-admin → `/`, admin → renders the panel.

This is a **frontend convenience only**. Every admin mutation must be
independently re-checked server-side (`req.user.role === "ADMIN"`). The
backend does: every `/api/v2/admin/*` route runs `verifyJWT` + `verifyAdmin`
(`backend/routes/admin.route.js`), and delete-any-blog checks the role in
`blog.service.js#deleteABlog`. Reports and settings have no backend yet — see
"What needs a real backend endpoint" below.

## Data contracts

### Dashboard — `getAdminDashboard({ growthRange })` — **wired**
`GET /api/v2/admin/dashboard?growthRange=7d|30d|90d`
```js
{
  stats: {
    totalUsers, usersChange,       // % growth of the total over the last 30 days;
    totalBlogs, blogsChange,       // null when there was nothing 30 days ago
    publishedBlogs, draftBlogs,    // no % change: status history isn't stored
  },
  userGrowth: [{ label, date, users }],       // total users at the end of each day (UTC) of the range
  publishingActivity: [{ label, published, draft }], // blogs created per month, last 6 months
  statusDistribution: [{ status, count }],    // "Published"|"Draft"|"Archived", zero counts left out
  recentBlogs: [...Blog],                     // same shape as the Blogs rows, newest 5
  recentUsers: [...User],                     // same shape as the Users rows, newest 5
}
```
Changing the range reloads the whole dashboard call; there is no separate
growth endpoint.

### Blogs — `getAdminBlogs({ page, limit, query, status, author, sort })` — **wired**
```js
{
  rows: [{
    id, title, slug, author,          // author: display name (string), not an id
    status,                           // "published" | "draft" | "archived"
    views, likes, coverImageUrl,      // coverImageUrl may be null
    createdAt,                        // ISO string
  }],
  pagination: { page, limit, totalItems, totalPages },
  stats: { total, published, draft, archived },
  authors: [string],                  // distinct author names, for the filter dropdown
}
```
`adminApi.js`'s `getAdminBlogs` calls `GET /api/v2/admin/blogs` — **live**
(`backend/routes/admin.route.js`, `verifyJWT` + `verifyAdmin`, any
status/any author, unlike the public `GET /blogs` which is published-only).
`status`/`author` are only sent when actually filtering (not the literal
string `"all"`). `likes` is a real per-blog count (`backend/repository/admin.repository.js#countLikesPerBlog`).

`updateAdminBlogStatus(id, status)` → `PATCH /api/v2/admin/blogs/:blogId/status`
(any blog; `publishedAt` is set when moved to published, cleared otherwise).
`deleteAdminBlog(id)` → the public `DELETE /api/v2/blogs/delete-blog/:blogId`,
which already lets an admin delete any blog. "View"/"Edit" go to the public
`/blog/:slug` and `/blog/:slug/edit` pages.

### Users — `getAdminUsers({ page, limit, query, role, status, sort })` — **wired**
```js
{
  rows: [{
    id, name, email, avatarUrl,       // avatarUrl may be null
    role,                             // "ADMIN" | "READER"
    status,                           // "active" | "suspended" — see caveat below
    blogsCount, joinedAt,
  }],
  pagination: { page, limit, totalItems, totalPages },
  stats: { total, admins, active, suspended },
}
```
`adminApi.js`'s `getAdminUsers` calls `GET /api/v2/admin/users` — **live**
(`backend/routes/admin.route.js`). `role`/`status` are only sent when
actually filtering.

**User status:** `users.status` (`"active" | "suspended"`) is a real column
(migration `20260904115754-add-status-in-user.js`). `getAdminUsersList`
filters on it, and the backend enforces it: a suspended user can't log in,
refresh a session, or pass `verifyJWT`.

Wired mutations (all refuse the admin's own account with a 400, so the last
admin can't lock everyone out):
- `updateAdminUserRole(id, role)` → `PATCH /api/v2/admin/users/:userId/role`
- `updateAdminUserStatus(id, status)` → `PATCH /api/v2/admin/users/:userId/status`
  (suspending also clears their refresh token)
- `deleteAdminUser(id)` → `DELETE /api/v2/admin/users/:userId`. The database
  cascades to their blogs, likes and blog tags; their cover images and avatar
  are queued for deletion from storage.

A failed action keeps its modal open and shows the server's message.

### Reports — `getAdminReports({ page, limit, status })` — **wired**
`GET /api/v2/admin/reports?page&limit&status`
```js
{
  rows: [{
    id, targetType,                   // "blog" | "user"
    targetId, targetTitle,            // blog title or user name; "Deleted blog/user" if gone
    targetSlug, targetStatus,         // blogs only (null for users)
    reportedBy,                       // reporter's name
    reason,                           // readable label, e.g. "Harassment or hate"
    details,                          // may be null
    status,                           // "pending" | "resolved" | "dismissed"
    createdAt,
  }],
  pagination: { page, limit, totalItems, totalPages },
  counts: { all, pending, resolved, dismissed },
}
```
`updateAdminReportStatus(id, status)` → `PATCH /api/v2/admin/reports/:reportId/status`
(records who reviewed it and when).

Readers file reports with `POST /api/v2/reports` (`ReportButton.jsx`, on the
blog page's actions and the author card). Login required, 10 an hour, one
report per reader per target; you can't report your own blog or yourself.

### Settings — `getAdminSettings()` — **wired**
`GET /api/v2/admin/settings`, saved per section with
`PATCH /api/v2/admin/settings/:section` (one save button per card). Stored in
the `settings` table; `backend/services/settings.service.js` holds the
defaults and the rules for each value.
```js
{
  general: { siteName, siteDescription, maintenanceMode },
  security: { requireEmailVerification, sessionTimeoutMinutes, maxLoginAttempts },
  moderation: { requireApprovalForNewAuthors, autoTrustAfterApproval, autoHideAfterReports },
  seo: { shareImageUrl, googleVerification, twitterHandle },
  contact: { contactEmail, announcement },
}
```
What each one does:
- `siteName` / `siteDescription`: browser title and meta description
  (`RootLayout.jsx`, via the public `GET /api/v2/settings/public`).
- `maintenanceMode`: visitors see a maintenance page; the API refuses every
  change except from admins (`maintenance.middleware.js`). Login stays open.
- `requireEmailVerification`: a reader can't publish until they click the
  link emailed at sign-up (`/verify-email`, valid 24 hours; "Resend link" on
  the Write page). Admins are never blocked.
- `sessionTimeoutMinutes`: lifetime of the refresh token and its cookie.
- `maxLoginAttempts`: wrong passwords before a 15-minute lock.
- `autoHideAfterReports`: a published blog with this many open reports is
  archived.
- `requireApprovalForNewAuthors`: when an author who isn't trusted publishes,
  the post goes to `pending` ("In review") instead. Admins approve it
  (→ published) or send it back to draft from Blog Management.
- `autoTrustAfterApproval`: approving a pending post marks its author
  trusted, so their later posts go live at once. Admins can also trust or
  untrust anyone by hand (Users → Trust author).

Existing users at the time of the migration were marked verified, and admins
plus anyone with a published post were marked trusted, so turning these on
locks nobody out.

- `shareImageUrl`: picture shown when a link is shared. Uploaded with
  `POST /api/v2/admin/settings/seo/share-image` (field `image`), removed with
  `DELETE` on the same path; the old file is deleted from storage.
- `googleVerification` / `twitterHandle`: the `google-site-verification`
  meta tag and `twitter:site`.
- `contactEmail`: email on the Contact page (empty = support@bytelog.com).
- `announcement`: pink bar above the public site (max 160 characters).

Meta tags are set by script in `RootLayout.jsx`. Google reads them;
WhatsApp, X and LinkedIn link previews do not (they don't run scripts).

Admin email alerts (new report / new user) were dropped on purpose.

### Admin profile — `getAdminProfile()` — **wired**
`GET /api/v2/users/current-user` → `{ id, username, fullName, email, avatarImageUrl, role, status, createdAt }`.
`AdminProfile.jsx` shows `AuthContext`'s user at once, then fills in fresh
values (including `status`) from this call.

Editing (admins and readers, shared components in `src/components/profile/`):
- `PATCH /api/v2/users/me` `{ fullName?, username?, email? }`: a taken
  username or email gets 409; a new email must be verified again.
- `PATCH /api/v2/users/me/avatar` (field `avatar`, image, 5 MB max): the old
  photo is deleted from storage. There's no "remove photo": every account
  needs one.

The profile opens from the name at the bottom of the admin sidebar.

### Tags: `getAdminTags()`: **wired**
`GET /api/v2/admin/tags` → `[{ id, name, slug, groupName, featured, blogCount, publishedCount }]`.
- `POST /admin/tags` `{ tags: [{ name, group }] }` adds the ones that don't exist yet (names are compared without case) → `{ created, skipped }`.
- `PATCH /admin/tags/:tagId` `{ name?, group?, featured? }` renames, regroups or (un)features (max 6 featured, else 400); the slug, and so every `/tags/:slug` link, stays.
- `DELETE /admin/tags/:tagId?moveTo=ID` removes the tag from its posts (posts are kept), optionally giving them another tag first.

- `GET /admin/tag-requests` → pending requests with `requester { id, username, fullName }`; `PATCH /admin/tag-requests/:requestId` `{ action: "approve" | "reject", group? }` (approve creates the tag).
- `POST /api/v2/tags/requests` `{ name, group? }` (any signed-in writer): 409 if the tag exists or is already requested, 429 after 3 open requests.

Writers still pick from this list; they can't create tags, only request one from the editor. Featured tags come first in the picker and Browse by topic. Public tag pages live at `/tags/:slug` (`src/pages/TagPage.jsx`); tag chips on cards and posts link there. Each tag has a group (`groupName`: tech, learning, life, ideas, or null for Other; list in `src/components/blog/tagGroups.js`), used by the editor picker, the Blogs filter, Browse by topic and Admin → Tags. `publishedCount` counts only published posts. `AdminTags.jsx` holds a 36-tag starter set (also in `seeders/seedTags.js`).

## Current state

Every admin page is **live** (`backend/routes/admin.route.js`, every route
`verifyJWT` + `verifyAdmin`): dashboard, blogs, users, reports, settings,
profile. All checked against a real MySQL + Redis with the repo's migrations.

## Not built yet

- **Settings left out:** see the Settings section above.

## Component/design notes for future maintainers

- Brand accents (cyan `#55DDE0` / pink `#FF2DAA`) are hardcoded hex, matching
  the same convention the public site uses (`src/components/blog/blogUi.jsx`).
  They are **not** bound to the `cupcake`/`night` DaisyUI theme tokens on
  purpose — a chart's "published" color should read as the same cyan in both
  themes. Chrome (grid lines, axis labels, borders) uses `currentColor` +
  `text-base-content/*` Tailwind classes instead, which *does* react to theme.
- The three chart components (`src/admin/components/charts/`) are
  dependency-free inline SVG, sized via `viewBox` + `width: 100%` for
  responsiveness — no chart library was added.
- Routing is `react-router-dom` (already the only router in this project).
  Two files from the earlier pass (`AdminRoute.jsx`, `AdminSidebar.jsx`) were
  originally written against `@tanstack/react-router`, which was never
  installed — they were rewritten for `react-router-dom` rather than adding a
  second router. `AdminLayout.jsx` uses a standard react-router-dom nested
  route + `<Outlet/>`.
- `AdminActionMenu.jsx` and `AdminEmptyState.jsx` were similarly rewritten —
  the earlier pass used `lucide-react` (never installed) and shadcn/ui-style
  utility classes (`bg-card`, `text-foreground`, `border-border`) that don't
  exist in this project's Tailwind config. Both now use FontAwesome + DaisyUI
  classes, matching every other file in `src/admin/`.
