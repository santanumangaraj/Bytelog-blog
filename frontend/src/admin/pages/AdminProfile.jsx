import { useEffect, useState } from "react";
import { api, unwrap } from "../data/apiBridge.js";
import { useAdminAuth } from "../auth/useAdminAuth.js";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import AdminStatusBadge from "../components/AdminStatusBadge.jsx";
import AvatarUploader from "../../components/profile/AvatarUploader.jsx";
import ProfileDetailsForm from "../../components/profile/ProfileDetailsForm.jsx";
import ChangePasswordCard from "../../components/profile/ChangePasswordCard.jsx";
import { formatDate } from "../../components/blog/blogUi.jsx";

const Row = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 border-t border-base-300 py-3 first:border-0">
    <span className="text-sm text-base-content/60">{label}</span>
    <span className="text-sm font-medium text-base-content">{children}</span>
  </div>
);

/* Your own account: photo, details, password. Opened from your name at the
   bottom of the sidebar. */
const AdminProfile = () => {
  const { user: authUser } = useAdminAuth();
  const [user, setUser] = useState(authUser);

  // Fresh copy (status, verified flag) on open; the session user shows first.
  useEffect(() => {
    api.getAdminProfile().then((res) => setUser((prev) => ({ ...prev, ...unwrap(res) }))).catch(() => {});
  }, []);

  const merge = (u) => setUser((prev) => ({ ...prev, ...u }));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader label="Account" title="Your profile" subtitle="How you appear on ByteLog." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <section className="rounded-3xl border border-base-300 bg-base-100 p-6 shadow-sm">
            <h2 className="font-barlow mb-4 text-2xl font-bold text-base-content">Profile photo</h2>
            <AvatarUploader user={user} size={160} onUpdated={merge} />
          </section>

          <section className="rounded-3xl border border-base-300 bg-base-100 p-6 shadow-sm">
            <h2 className="font-barlow mb-2 text-2xl font-bold text-base-content">Account</h2>
            <Row label="Role"><AdminStatusBadge status={user?.role} /></Row>
            <Row label="Status"><AdminStatusBadge status={user?.status ?? "active"} /></Row>
            <Row label="Email">
              <AdminStatusBadge status={user?.emailVerified === false ? "unverified" : "active"} label={user?.emailVerified === false ? "Unverified" : "Verified"} />
            </Row>
            <Row label="Joined">{formatDate(user?.createdAt) || "—"}</Row>
          </section>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <ProfileDetailsForm user={user} onUpdated={merge} className="border border-base-300 shadow-sm" />
          <ChangePasswordCard />
        </div>
      </div>
    </div>
  );
};

export default AdminProfile;
