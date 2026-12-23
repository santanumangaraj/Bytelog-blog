import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  faFileLines,
  faPenToSquare,
  faEye,
  faTrashCan,
  faArrowRightArrowLeft,
  faCheck,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { api, errorMessage, listOf, paginationOf, unwrap } from "../data/apiBridge.js";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminTabs from "../components/AdminTabs.jsx";
import AdminTable from "../components/AdminTable.jsx";
import AdminStatusBadge from "../components/AdminStatusBadge.jsx";
import AdminActionMenu from "../components/AdminActionMenu.jsx";
import AdminConfirmModal from "../components/AdminConfirmModal.jsx";
import AdminSearch from "../components/AdminSearch.jsx";
import AdminFilters, { AdminSelect, AdminRefreshButton } from "../components/AdminFilters.jsx";
import AdminPagination from "../components/AdminPagination.jsx";
import AdminEmptyState from "../components/AdminEmptyState.jsx";
import { CYAN, PINK } from "../../components/blog/blogUi.jsx";

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "published", label: "Published" },
  { value: "pending", label: "In review" },
  { value: "draft", label: "Draft" },
  { value: "archived", label: "Archived" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
];

const INITIAL_FILTERS = { page: 1, limit: 8, query: "", status: "all", author: "all", sort: "newest" };

const AdminBlogs = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => ({
    ...INITIAL_FILTERS,
    author: searchParams.get("author") || "all",
  }));
  const [result, setResult] = useState({ rows: [], pagination: {}, stats: {}, authors: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [statusTarget, setStatusTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState("draft");
  const [statusSaving, setStatusSaving] = useState(false);

  const load = useCallback(
    async (isRefresh = false) => {
      isRefresh ? setRefreshing(true) : setLoading(true);
      setError(false);
      try {
        const res = unwrap(await api.getAdminBlogs(filters));
        if (!res) throw new Error("empty response");
        setResult({
          rows: listOf(res, "rows"),
          pagination: paginationOf(res, res.rows?.length ?? 0),
          stats: res.stats ?? {},
          authors: res.authors ?? [],
        });
      } catch {
        setError(true);
      } finally {
        isRefresh ? setRefreshing(false) : setLoading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const setFilter = (patch) => setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));

  // Shown inside whichever modal's action failed; cleared when it closes.
  const [actionError, setActionError] = useState("");
  const closeModals = () => {
    setDeleteTarget(null);
    setStatusTarget(null);
    setActionError("");
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError("");
    try {
      await api.deleteAdminBlog(deleteTarget.id);
      closeModals();
      load(true);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const openStatusModal = (row) => {
    setStatusTarget(row);
    setNextStatus(row.status === "pending" ? "published" : row.status);
  };

  const confirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusSaving(true);
    setActionError("");
    try {
      await api.updateAdminBlogStatus(statusTarget.id, nextStatus);
      closeModals();
      load(true);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setStatusSaving(false);
    }
  };

  // One-click approve / send back; errors show under the filters.
  const [quickError, setQuickError] = useState("");
  const quickStatus = async (row, status) => {
    setQuickError("");
    try {
      await api.updateAdminBlogStatus(row.id, status);
      load(true);
    } catch (err) {
      setQuickError(errorMessage(err));
    }
  };

  const columns = [
    {
      key: "cover",
      label: "Cover",
      width: "w-16",
      render: (row) =>
        row.coverImageUrl ? (
          <img src={row.coverImageUrl} alt="" className="size-10 rounded-lg object-cover" />
        ) : (
          <div
            className="size-10 rounded-lg"
            style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${PINK})` }}
          />
        ),
    },
    {
      key: "title",
      label: "Title",
      render: (row) => <p className="max-w-[280px] truncate font-semibold text-base-content">{row.title}</p>,
    },
    { key: "author", label: "Author" },
    { key: "status", label: "Status", render: (row) => <AdminStatusBadge status={row.status} /> },
    { key: "views", label: "Views", align: "right", render: (row) => row.views.toLocaleString() },
    { key: "likes", label: "Likes", align: "right" },
    { key: "createdAt", label: "Created", render: (row) => new Date(row.createdAt).toLocaleDateString() },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (row) => (
        <div className="flex items-center justify-end gap-2">
          {row.status === "pending" && (
            <>
              <button type="button" onClick={() => quickStatus(row, "draft")} className="btn btn-xs h-8 rounded-full border-base-300 bg-base-100 px-3">
                Send back
              </button>
              <button type="button" onClick={() => quickStatus(row, "published")} className="btn btn-xs h-8 rounded-full border-0 bg-[#55DDE0] px-3 font-semibold text-[#062D2E] hover:bg-[#3fcfd2]">
                Approve
              </button>
            </>
          )}
        <AdminActionMenu title={row.title}
          actions={[
            ...(row.status === "pending"
              ? [
                  { label: "Approve", icon: faCheck, onClick: () => quickStatus(row, "published") },
                  { label: "Send back to draft", icon: faXmark, onClick: () => quickStatus(row, "draft") },
                ]
              : []),
            { label: "View", icon: faEye, onClick: () => navigate(`/blog/${row.slug}`) },
            { label: "Edit", icon: faPenToSquare, onClick: () => navigate(`/blog/${row.slug}/edit`) },
            { label: "Change Status", icon: faArrowRightArrowLeft, onClick: () => openStatusModal(row) },
            { label: "Delete", icon: faTrashCan, danger: true, onClick: () => setDeleteTarget(row) },
          ]}
        />
        </div>
      ),
    },
  ];

  const st = result.stats;
  const statusTabs = [
    { value: "all", label: "All", count: st.total },
    { value: "pending", label: "In review", count: st.pending },
    { value: "published", label: "Published", count: st.published },
    { value: "draft", label: "Drafts", count: st.draft },
    { value: "archived", label: "Archived", count: st.archived },
  ];

  const authorOptions = [
    { value: "all", label: "All authors" },
    ...result.authors.map((a) => ({ value: a, label: a })),
  ];

  if (error) {
    return (
      <AdminEmptyState
        title="Couldn't load blogs"
        description="Something went wrong fetching blog data."
        icon={faFileLines}
        action={
          <button type="button" onClick={() => load()} className="btn btn-sm rounded-full">
            Try again
          </button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        label="Content"
        title="Blogs"
        subtitle="Every post on ByteLog. New authors' posts wait here for review."
        actions={
          <button type="button" onClick={() => navigate("/admin/write")} className="btn rounded-full border-0 bg-gradient-to-br from-[#55DDE0] to-[#FF2DAA] px-6 font-semibold text-white">
            + Write a post
          </button>
        }
      />

      <AdminTabs label="Status" tabs={statusTabs} value={filters.status} onChange={(status) => setFilter({ status })} />

      <div>
        <AdminFilters>
          <AdminSearch
            value={filters.query}
            onChange={(query) => setFilter({ query })}
            placeholder="Search by title or author..."
            className="sm:w-72"
          />
          <AdminSelect label="Author" value={filters.author} onChange={(author) => setFilter({ author })} options={authorOptions} className="sm:w-44" />
          <AdminSelect label="Sort" value={filters.sort} onChange={(sort) => setFilter({ sort })} options={SORT_OPTIONS} className="sm:w-40" />
          <AdminRefreshButton onClick={() => load(true)} loading={refreshing} />
        </AdminFilters>

        {quickError && <p className="mt-3 text-sm text-error">{quickError}</p>}

        <AdminTable
          columns={columns}
          data={result.rows}
          loading={loading}
          rowKey="id"
          emptyMessage="No blogs match these filters."
        />

        <AdminPagination
          page={result.pagination.currentPage ?? 1}
          totalPages={result.pagination.totalPages ?? 1}
          totalItems={result.pagination.totalItems ?? 0}
          limit={filters.limit}
          onPageChange={(page) => setFilter({ page })}
        />
      </div>

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this blog?"
        description={deleteTarget ? `"${deleteTarget.title}" will be permanently removed. This cannot be undone.` : ""}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={closeModals}
        onConfirm={confirmDelete}
      >
        {actionError && <p className="text-sm text-error">{actionError}</p>}
      </AdminConfirmModal>

      <AdminConfirmModal
        open={Boolean(statusTarget)}
        title="Change blog status"
        description={statusTarget ? `Update the status of "${statusTarget.title}".` : ""}
        confirmLabel="Save"
        variant="default"
        loading={statusSaving}
        onCancel={closeModals}
        onConfirm={confirmStatusChange}
      >
        {actionError && <p className="mb-2 text-sm text-error">{actionError}</p>}
        <select
          value={nextStatus}
          onChange={(e) => setNextStatus(e.target.value)}
          className="select select-sm select-bordered w-full rounded-xl"
        >
          {STATUS_OPTIONS.filter((o) => o.value !== "all" && o.value !== "pending").map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </AdminConfirmModal>
    </div>
  );
};

export default AdminBlogs;
