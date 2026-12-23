import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faUsers,
  faFileLines,
  faPenToSquare,
  faEye,
  faTrashCan,
  faRotateRight,
  faHourglassHalf,
  faFlag,
} from "@fortawesome/free-solid-svg-icons";
import { useAdminAuth } from "../auth/useAdminAuth.js";
import { api, errorMessage, listOf, unwrap } from "../data/apiBridge.js";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminStatCard from "../components/AdminStatCard.jsx";
import AdminTable from "../components/AdminTable.jsx";
import AdminStatusBadge from "../components/AdminStatusBadge.jsx";
import AdminActionMenu from "../components/AdminActionMenu.jsx";
import AdminConfirmModal from "../components/AdminConfirmModal.jsx";
import AdminEmptyState from "../components/AdminEmptyState.jsx";
import { AdminCardSkeleton } from "../components/AdminLoadingState.jsx";
import UserGrowthChart from "../components/charts/UserGrowthChart.jsx";
import PublishingActivityChart from "../components/charts/PublishingActivityChart.jsx";
import StatusDistributionChart from "../components/charts/StatusDistributionChart.jsx";

const RANGE_OPTIONS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
];

// Posts waiting for review + how many reports are open.
const useAttention = () => {
  const [state, setState] = useState({ pending: [], openReports: 0, loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    Promise.all([
      api.getAdminBlogs({ status: "pending", limit: 5, sort: "oldest" }),
      api.getAdminReports({ status: "pending", limit: 1 }),
    ])
      .then(([blogs, reports]) =>
        setState({ pending: listOf(unwrap(blogs) ?? {}, "rows"), openReports: unwrap(reports)?.counts?.pending ?? 0, loading: false }),
      )
      .catch(() => setState((prev) => ({ ...prev, loading: false })));
  }, [version]);
  return [state, () => setVersion((v) => v + 1)];
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAdminAuth();
  const [attention, reloadAttention] = useAttention();
  const [quickError, setQuickError] = useState("");

  const decide = async (row, status) => {
    setQuickError("");
    try {
      await api.updateAdminBlogStatus(row.id, status);
      reloadAttention();
      load();
    } catch (err) {
      setQuickError(errorMessage(err));
    }
  };
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [range, setRange] = useState("7d");
  const [growth, setGrowth] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = unwrap(await api.getAdminDashboard({ growthRange: range }));
      if (!res) throw new Error("empty response");
      setData(res);
      setGrowth(res.userGrowth ?? []);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [range]);

  // The dashboard call returns userGrowth for the chosen range, so a range
  // change simply reloads it.
  useEffect(() => {
    load();
  }, [load]);

  const [deleteError, setDeleteError] = useState("");

  const confirmDeleteBlog = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api.deleteAdminBlog(deleteTarget.id);
      setDeleteTarget(null);
      load();
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const blogColumns = [
    {
      key: "title",
      label: "Blog",
      render: (row) => (
        <div className="min-w-0 max-w-[220px]">
          <p className="truncate font-medium text-base-content">{row.title}</p>
        </div>
      ),
    },
    { key: "author", label: "Author" },
    { key: "status", label: "Status", render: (row) => <AdminStatusBadge status={row.status} /> },
    { key: "views", label: "Views", align: "right", render: (row) => row.views.toLocaleString() },
    { key: "likes", label: "Likes", align: "right" },
    {
      key: "createdAt",
      label: "Created",
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      width: "w-12",
      render: (row) => (
        <AdminActionMenu
          actions={[
            { label: "View", icon: faEye, onClick: () => navigate(`/blog/${row.slug}`) },
            { label: "Edit", icon: faPenToSquare, onClick: () => navigate(`/blog/${row.slug}/edit`) },
            { label: "Delete", icon: faTrashCan, danger: true, onClick: () => setDeleteTarget(row) },
          ]}
        />
      ),
    },
  ];

  const userColumns = [
    {
      key: "name",
      label: "User",
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <div className="avatar placeholder">
            <div className="size-8 rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
              <span>{row.name.slice(0, 2).toUpperCase()}</span>
            </div>
          </div>
          <span className="truncate font-medium text-base-content">{row.name}</span>
        </div>
      ),
    },
    { key: "email", label: "Email", className: "text-base-content/70" },
    { key: "role", label: "Role", render: (row) => <AdminStatusBadge status={row.role} /> },
    { key: "blogsCount", label: "Blogs", align: "right" },
    { key: "status", label: "Status", render: (row) => <AdminStatusBadge status={row.status} /> },
    {
      key: "joinedAt",
      label: "Joined",
      render: (row) => new Date(row.joinedAt).toLocaleDateString(),
    },
    {
      key: "actions",
      label: "",
      align: "right",
      width: "w-12",
      render: () => (
        <AdminActionMenu
          actions={[{ label: "Manage users", icon: faUsers, onClick: () => navigate("/admin/users") }]}
        />
      ),
    },
  ];

  if (error) {
    return (
      <AdminEmptyState
        title="Couldn't load the dashboard"
        description="Something went wrong fetching admin stats."
        icon={faRotateRight}
        action={
          <button type="button" onClick={load} className="btn btn-sm rounded-full">
            Try again
          </button>
        }
      />
    );
  }

  const stats = data?.stats;

  const firstName = (user?.fullName ?? "").split(" ")[0];
  const { pending, openReports } = attention;

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        label="Overview"
        title={firstName ? `Good to see you, ${firstName}` : "Dashboard"}
        subtitle="What needs you first, then how ByteLog is doing."
        actions={
          <div role="group" aria-label="Range" className="flex rounded-full border border-base-300 bg-base-100 p-1">
            {RANGE_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={range === o.value}
                onClick={() => setRange(o.value)}
                className={`min-h-9 rounded-full px-4 text-sm ${range === o.value ? "bg-base-content font-semibold text-base-100" : "text-base-content/70"}`}
              >
                {o.label}
              </button>
            ))}
          </div>
        }
      />

      <section className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-barlow text-2xl font-bold text-base-content">Needs your attention</h2>
          <span className="text-sm text-base-content/60">
            {pending.length} in review · {openReports} open {openReports === 1 ? "report" : "reports"}
          </span>
        </div>
        {quickError && <p className="mt-2 text-sm text-error">{quickError}</p>}
        <div className="mt-3 flex flex-col gap-2">
          {pending.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-base-200 p-3">
              {row.coverImageUrl ? (
                <img src={row.coverImageUrl} alt="" className="size-12 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="size-12 shrink-0 rounded-xl bg-gradient-to-br from-[#55DDE0] to-[#FF2DAA]" />
              )}
              <div className="min-w-0 flex-1 basis-56">
                <p className="truncate font-semibold text-base-content">{row.title}</p>
                <p className="text-sm text-base-content/60">
                  {row.author} · sent {new Date(row.createdAt).toLocaleDateString()}
                </p>
              </div>
              <button type="button" onClick={() => navigate(`/blog/${row.slug}`)} className="btn btn-ghost btn-sm rounded-full">
                Preview
              </button>
              <button type="button" onClick={() => decide(row, "draft")} className="btn btn-sm rounded-full border-base-300 bg-base-100">
                Send back
              </button>
              <button type="button" onClick={() => decide(row, "published")} className="btn btn-sm rounded-full border-0 bg-[#55DDE0] font-semibold text-[#062D2E] hover:bg-[#3fcfd2]">
                Approve
              </button>
            </div>
          ))}
          {openReports > 0 && (
            <button type="button" onClick={() => navigate("/admin/reports")} className="flex items-center gap-3 rounded-2xl bg-base-200 p-3 text-left">
              <span className="grid size-12 place-items-center rounded-xl bg-error/15 text-error"><FontAwesomeIcon icon={faFlag} /></span>
              <span className="flex-1 font-semibold text-base-content">{openReports} open {openReports === 1 ? "report" : "reports"} to review</span>
              <span className="text-sm font-semibold text-[#C8157F] dark:text-[#FF6CC4]">Open reports →</span>
            </button>
          )}
          {!attention.loading && !pending.length && !openReports && (
            <p className="rounded-2xl bg-base-200 p-4 text-sm text-base-content/70">All clear. Nothing waiting for you.</p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard icon={faFileLines} label="Blogs" value={stats?.totalBlogs ?? 0} change={stats?.blogsChange} hint={`${stats?.publishedBlogs ?? 0} published · ${stats?.draftBlogs ?? 0} draft`} accent="#FF2DAA" loading={loading && !data} />
        <AdminStatCard icon={faUsers} label="Users" value={stats?.totalUsers ?? 0} change={stats?.usersChange} accent="#55DDE0" loading={loading && !data} />
        <AdminStatCard icon={faHourglassHalf} label="In review" value={stats?.pendingBlogs ?? 0} hint="waiting for you" highlight accent="#FF2DAA" loading={loading && !data} />
        <AdminStatCard icon={faFlag} label="Open reports" value={openReports} hint={openReports ? "to review" : "all clear"} accent="#F87171" loading={attention.loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm xl:col-span-2">
          <div className="mb-4">
            <h2 className="font-barlow text-2xl font-bold text-base-content">New users</h2>
          </div>
          {loading && !data ? <AdminCardSkeleton className="h-60" /> : <UserGrowthChart data={growth ?? []} />}
        </div>

        <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
          <h2 className="font-barlow mb-4 text-2xl font-bold text-base-content">Posts by status</h2>
          {loading && !data ? (
            <AdminCardSkeleton className="h-60" />
          ) : (
            <StatusDistributionChart data={data?.statusDistribution ?? []} />
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-base-300 bg-base-100 p-5 shadow-sm">
        <h2 className="font-barlow mb-4 text-2xl font-bold text-base-content">Posts per month</h2>
        {loading && !data ? (
          <AdminCardSkeleton className="h-60" />
        ) : (
          <PublishingActivityChart data={data?.publishingActivity ?? []} />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div>
          <h2 className="font-barlow mb-3 text-2xl font-bold text-base-content">Recent blogs</h2>
          <AdminTable
            columns={blogColumns}
            data={listOf(data ?? {}, "recentBlogs")}
            loading={loading && !data}
            emptyMessage="No blogs yet."
            rowKey="id"
          />
        </div>
        <div>
          <h2 className="font-barlow mb-3 text-2xl font-bold text-base-content">Recent users</h2>
          <AdminTable
            columns={userColumns}
            data={listOf(data ?? {}, "recentUsers")}
            loading={loading && !data}
            emptyMessage="No users yet."
            rowKey="id"
          />
        </div>
      </div>

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this blog?"
        description={deleteTarget ? `"${deleteTarget.title}" will be permanently removed.` : ""}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onCancel={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
        onConfirm={confirmDeleteBlog}
      >
        {deleteError && <p className="text-sm text-error">{deleteError}</p>}
      </AdminConfirmModal>
    </div>
  );
};

export default AdminDashboard;
