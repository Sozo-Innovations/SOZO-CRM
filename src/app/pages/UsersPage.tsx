import {
  Edit2,
  History,
  Loader2,
  Lock,
  LockOpen,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users2,
} from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { AddUserModal } from "../components/modals/AddUserModal";
import { adminApi, userApi } from "../../lib/api";
import { toast } from "sonner";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type AppUser = {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  role?: string;
  status?: string;
  isLocked?: boolean;
  activity?: string;
};

type SeatUsage = { plan: string; used: number; limit: number | null; remaining: number | null; isAtLimit: boolean };

/* Same tokens as the landing page and the dashboard components. */
const C = {
  ink: "#14213D",
  inkSoft: "#4B5566",
  paper: "#F7F4EE",
  line: "#E4DED3",
  teal: "#0F766E",
  tealTint: "#E3F1EE",
  alert: "#BE123C",
  alertTint: "#FFF1F3",
  alertLine: "#FECDD3",
};

const rootStyle = {
  fontFamily: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as CSSProperties;
const displayStyle = {
  fontFamily: "'Fraunces', Georgia, serif",
  letterSpacing: "-0.02em",
} as CSSProperties;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F766E]/25";

const fieldClass = `min-h-11 w-full rounded-xl border bg-white text-[15px] outline-none transition placeholder:text-[#6B7280] hover:border-[#C9C1B2] focus:border-[#0F766E] focus:ring-4 focus:ring-[#0F766E]/10`;

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

const iconButton = `grid h-11 w-11 place-items-center rounded-xl transition-colors duration-200 hover:bg-[#F7F4EE] ${focusRing}`;

export function UsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All Roles");
  const [showAddModal, setShowAddModal] = useState(false);
  const [seatUsage, setSeatUsage] = useState<SeatUsage | null>(null);

  useEffect(() => {
    fetchUsers();
  }, [roleFilter]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (roleFilter !== "All Roles") params.role = roleFilter.toLowerCase().replace(" ", "_");
      if (search) params.search = search;

      const res: any = await adminApi.users.list(params);
      const userData = res.data?.users || res.users || (Array.isArray(res) ? res : []);
      setUsers(userData);
      setSeatUsage(res.data?.seatUsage || null);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this user? This action is permanent.")) {
      try {
        await userApi.deleteUser(id);
        fetchUsers();
        toast.success("User deleted successfully");
      } catch (err) {
        console.error("Failed to delete user:", err);
        toast.error("Failed to delete user. Please try again.");
      }
    }
  };

  const handleToggleLock = async (user: AppUser) => {
    const id = user._id || user.id;
    if (!id) return;

    const isLocked = user.status !== "Active";
    const nextIsLocked = !isLocked;

    try {
      await adminApi.users.lockUser(id, nextIsLocked);
      fetchUsers();
      toast.success(nextIsLocked ? "User locked successfully" : "User unlocked successfully");
    } catch (err) {
      console.error("Failed to update user lock status:", err);
      toast.error("Unable to update user lock status. Please try again.");
    }
  };

  const handleEditUser = async (user: AppUser) => {
    const id = user._id || user.id;
    if (!id) return;

    const newEmail = window.prompt("Enter new email for this user:", user.email);
    if (newEmail === null) return;

    const newPassword = window.prompt("Enter new password for this user (leave blank to keep current):", "");
    const payload: Record<string, any> = {};
    if (newEmail.trim()) payload.email = newEmail.trim();
    if (newPassword) payload.password = newPassword;

    if (!payload.email && !payload.password) {
      toast.error("Please provide an email or password to update.");
      return;
    }

    try {
      await adminApi.users.updateCredentials(id, payload);
      fetchUsers();
      toast.success("User credentials updated successfully.");
    } catch (err) {
      console.error("Failed to edit user:", err);
      toast.error("Unable to update user details. Please try again.");
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchUsers();
  };

  const isAdmin = localStorage.getItem("userRole") === "ADMIN";
  const isAtSeatLimit = Boolean(seatUsage?.isAtLimit);

  return (
    <div className="space-y-6" style={{ ...rootStyle, color: C.ink }}>
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-medium sm:text-4xl" style={displayStyle}>
            User management
          </h1>
          <p className="mt-1.5 text-[15px] leading-6" style={{ color: C.inkSoft }}>
            Manage roles, permissions and who can access your workspace.
          </p>
          {seatUsage && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-semibold" style={{ color: isAtSeatLimit ? C.alert : C.teal }}>
                {seatUsage.limit === null ? `${seatUsage.used} team seats · Unlimited` : `${seatUsage.used} of ${seatUsage.limit} team seats used`}
              </span>
              {isAtSeatLimit && <Link to="/settings?tab=billing" className="font-semibold underline underline-offset-4" style={{ color: C.teal }}>Upgrade plan to add users</Link>}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          disabled={isAtSeatLimit}
          title={isAtSeatLimit ? "Your current plan has no remaining team seats" : "Create a new user"}
          className={`inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition sm:self-auto ${focusRing} ${isAtSeatLimit ? "cursor-not-allowed opacity-50" : "hover:-translate-y-0.5 hover:bg-[#0B5C56]"}`}
          style={{ background: C.teal }}
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Create new user
        </button>
      </div>

      {/* Table card */}
      <section
        className="overflow-hidden rounded-[28px] border bg-white shadow-[0_30px_80px_-45px_rgba(20,33,61,0.35)]"
        style={{ borderColor: C.line }}
        aria-label="Users"
      >
        {/* Toolbar */}
        <div
          className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
          style={{ borderColor: C.line }}
        >
          <form onSubmit={handleSearch} role="search" className="relative w-full sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2"
              style={{ color: C.inkSoft }}
              aria-hidden="true"
            />
            <SmoothInput
              type="search"
              aria-label="Search users by name, ID or email"
              placeholder="Search by name, ID or email"
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
              className={`${fieldClass} pl-11 pr-4`}
              style={{ borderColor: C.line }}
            />
          </form>

          <div className="flex items-center gap-2">
            <label htmlFor="role-filter" className="sr-only">
              Filter by role
            </label>
            <select
              id="role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className={`${fieldClass} w-auto px-4 font-semibold`}
              style={{ borderColor: C.line }}
            >
              <option>All Roles</option>
              <option>Agent Manager</option>
              <option>Counsellor</option>
              <option>Telecaller</option>
              <option>Alumni Manager</option>
            </select>
            <button
              type="button"
              onClick={fetchUsers}
              aria-label="Refresh users"
              title="Refresh users"
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors duration-200 hover:bg-[#F7F4EE] ${focusRing}`}
              style={{ borderColor: C.line, color: C.inkSoft }}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="relative min-h-[220px] overflow-x-auto" aria-busy={loading}>
          {loading && (
            <div
              role="status"
              className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-[1px]"
            >
              <Loader2 className="h-8 w-8 animate-spin" style={{ color: C.teal }} aria-hidden="true" />
              <span className="sr-only">Loading users</span>
            </div>
          )}

          {!loading && users.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: C.tealTint, color: C.teal }}>
                <Users2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="text-base font-semibold">No users found</p>
              <p className="max-w-sm text-sm leading-6" style={{ color: C.inkSoft }}>
                Try a different search or role, or create a new user to get started.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">Workspace users with their role, status and last activity</caption>
              <thead style={{ background: C.paper, color: C.inkSoft }}>
                <tr>
                  <th scope="col" className="px-6 py-3.5 font-semibold">User</th>
                  <th scope="col" className="px-6 py-3.5 font-semibold">Role</th>
                  <th scope="col" className="px-6 py-3.5 font-semibold">Status</th>
                  <th scope="col" className="px-6 py-3.5 font-semibold">Last activity</th>
                  <th scope="col" className="px-6 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user, index) => {
                  const isLocked = typeof user.isLocked === "boolean" ? user.isLocked : undefined;
                  const statusText =
                    typeof isLocked === "boolean" ? (isLocked ? "Locked" : "Active") : user.status || "Unknown";
                  const active = statusText.toLowerCase() === "active";
                  const userId = (user._id || user.id) as string;

                  return (
                    <tr
                      key={user._id || user.id || index}
                      className="border-t transition-colors duration-150 hover:bg-[#F7F4EE]/70"
                      style={{ borderColor: C.line }}
                    >
                      <th scope="row" className="px-6 py-4 font-normal">
                        <div className="flex items-center gap-3.5">
                          <span
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-semibold text-white"
                            style={{ background: C.ink }}
                            aria-hidden="true"
                          >
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold">{user.name}</p>
                            <p className="truncate text-sm" style={{ color: C.inkSoft }}>{user.email}</p>
                          </div>
                        </div>
                      </th>

                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 font-medium">
                          <Shield className="h-4 w-4" style={{ color: C.teal }} aria-hidden="true" />
                          {user.role || "-"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                          style={
                            active
                              ? { background: C.tealTint, color: C.teal }
                              : { background: C.alertTint, color: C.alert }
                          }
                        >
                          {!active && <Lock className="h-3 w-3" aria-hidden="true" />}
                          {statusText}
                        </span>
                        {isLocked && (
                          <p className="mt-1.5 text-xs leading-5" style={{ color: C.alert }}>
                            Locked. This user cannot access the system.
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2" style={{ color: C.inkSoft }}>
                          <History className="h-4 w-4" aria-hidden="true" />
                          {user.activity || "No activity yet"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        {/* Always visible: hover-only actions can't be reached by keyboard or touch. */}
                        <div className="flex items-center justify-end gap-1">
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(userId)}
                              aria-label={`Delete ${user.name}`}
                              title="Delete user"
                              className={`${iconButton} hover:!bg-[#FFF1F3] hover:text-[#BE123C]`}
                              style={{ color: C.inkSoft }}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditUser(user)}
                            aria-label={`Edit credentials for ${user.name}`}
                            title="Edit user"
                            className={`${iconButton} hover:!bg-[#E3F1EE] hover:text-[#0F766E]`}
                            style={{ color: C.inkSoft }}
                          >
                            <Edit2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleLock(user)}
                            aria-label={`${active ? "Lock" : "Unlock"} ${user.name}`}
                            title={active ? "Lock user" : "Unlock user"}
                            className={iconButton}
                            style={{ color: C.inkSoft }}
                          >
                            {active ? (
                              <Lock className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <LockOpen className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <AddUserModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchUsers} />
    </div>
  );
}
