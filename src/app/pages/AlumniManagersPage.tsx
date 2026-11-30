import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { SmoothInput } from "@/app/components/ui/smooth-input";
import { adminApi } from "../../lib/api";
import { AddUserModal } from "../components/modals/AddUserModal";
import { toast } from "sonner";

type Manager = {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
  gxId?: string;
  isActive: boolean;
};
type StatusFilter = "all" | "active" | "inactive";

const PAGE_SIZE = 10;

const initials = (name?: string) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

export function AlumniManagersPage() {
  const [managers, setManagers] = useState<Manager[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);

  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<{ id: string; name: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const latestRequest = useRef(0);

  // quiet = refresh in the background without swapping the table for skeleton rows
  const fetchManagers = useCallback(
    async (quiet = false) => {
      const requestId = ++latestRequest.current;
      if (!quiet) setLoading(true);
      setLoadError("");
      try {
        const params: Record<string, string | number> = { page, limit: PAGE_SIZE };
        if (statusFilter !== "all") params.status = statusFilter;
        if (appliedSearch) params.search = appliedSearch;

        const res: any = await adminApi.alumniManagers.list(params);
        if (requestId !== latestRequest.current) return; // a newer request replaced this one
        const data = res.data || res;
        const users: Manager[] = data.users || [];

        if (users.length === 0 && page > 1) {
          setPage((p) => p - 1); // the last row of this page was removed or filtered out
          return;
        }
        setManagers(users);
        setTotalPages(data.totalPages || 1);
        setTotalUsers(data.totalUsers || 0);
      } catch (err) {
        console.error("Failed to fetch alumni managers:", err);
        if (requestId !== latestRequest.current) return;
        setLoadError("We couldn't load alumni managers. Please try again.");
        toast.error("Failed to load alumni managers");
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [page, statusFilter, appliedSearch],
  );

  useEffect(() => {
    fetchManagers();
  }, [fetchManagers]);

  // Search as you type, after a short pause
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDeactivate && !dialog.open) dialog.showModal();
    if (!pendingDeactivate && dialog.open) dialog.close();
  }, [pendingDeactivate]);

  const applyStatus = async (id: string, nextActive: boolean) => {
    setTogglingId(id);
    try {
      await adminApi.alumniManagers.updateStatus(id, nextActive);
      toast.success(`Alumni Manager ${nextActive ? "activated" : "deactivated"} successfully`);
      setPendingDeactivate(null);
      await fetchManagers(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    } finally {
      setTogglingId(null);
    }
  };

  const handleToggleClick = (m: Manager) => {
    if (togglingId) return;
    if (m.isActive) setPendingDeactivate({ id: m._id, name: m.name || "this manager" });
    else applyStatus(m._id, true); // activating needs no confirmation
  };

  const clearFilters = () => {
    setSearch("");
    setAppliedSearch("");
    setStatusFilter("all");
    setPage(1);
  };

  const hasFilters = appliedSearch !== "" || statusFilter !== "all";
  const deactivating = !!pendingDeactivate && togglingId === pendingDeactivate.id;

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Alumni</p>
          <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">Alumni managers</h1>
          <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
            Manage your alumni relations team and see how each person is performing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add alumni manager
        </button>
      </header>

      <section aria-labelledby="managers-title" className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
        <div className="flex flex-col gap-4 border-b border-[var(--line)] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="managers-title" className="gx-display text-2xl font-medium">Team</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]" aria-live="polite">
              {loading || loadError ? "Loading managers…" : `${totalUsers} ${totalUsers === 1 ? "manager" : "managers"}${hasFilters ? " match your filters" : ""}`}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <form role="search" onSubmit={(e) => e.preventDefault()} className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <SmoothInput
                type="search"
                aria-label="Search by name, email or GX ID"
                placeholder="Search name, email or GX ID"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-4 text-sm text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </form>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  setPage(1);
                }}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-8 text-sm font-semibold outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="gx-display text-xl font-medium">Managers didn’t load</p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => fetchManagers()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <div className="min-h-[240px] overflow-x-auto" aria-busy={loading}>
            <table className="w-full min-w-[720px] text-left">
              <caption className="sr-only">Alumni managers with contact details, GX ID, status and actions</caption>
              <thead className="bg-[var(--paper)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">
                <tr>
                  <th scope="col" className="px-6 py-4">Manager</th>
                  <th scope="col" className="px-6 py-4">GX ID</th>
                  <th scope="col" className="px-6 py-4">Status</th>
                  <th scope="col" className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {loading &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={`sk-${i}`}>
                      <td colSpan={4} className="px-6 py-5">
                        <div className="h-10 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
                      </td>
                    </tr>
                  ))}

                {!loading &&
                  managers.map((m) => (
                    <tr key={m._id} className="transition-colors hover:bg-[var(--paper)]/60">
                      <th scope="row" className="px-6 py-4 font-normal">
                        <div className="flex items-center gap-3">
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold text-[var(--teal)]" aria-hidden="true">
                            {initials(m.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{m.name || "Unnamed"}</p>
                            <p className="truncate text-xs text-[var(--ink-soft)]">{m.email || "No email"}</p>
                            {m.phone && <p className="text-xs tabular-nums text-[var(--ink-soft)]">{m.phone}</p>}
                          </div>
                        </div>
                      </th>
                      <td className="px-6 py-4">
                        {m.gxId ? (
                          <span className="rounded-full bg-[var(--paper)] px-3 py-1 font-mono text-xs font-semibold">{m.gxId}</span>
                        ) : (
                          <span className="text-sm text-[var(--ink-soft)]">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            m.isActive ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"
                          }`}
                        >
                          {m.isActive ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                          {m.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/alumni-managers/${m._id}`}
                            aria-label={`View analytics for ${m.name || "manager"}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm font-semibold transition hover:border-[var(--ink)]/40"
                          >
                            <BarChart3 className="h-4 w-4" aria-hidden="true" /> View
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleToggleClick(m)}
                            disabled={togglingId !== null}
                            aria-label={`${m.isActive ? "Deactivate" : "Activate"} ${m.name || "manager"}`}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
                              m.isActive ? "text-rose-700 hover:bg-rose-50" : "text-[var(--teal)] hover:bg-[var(--teal-tint)]"
                            }`}
                          >
                            {togglingId === m._id && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            {m.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>

            {!loading && managers.length === 0 && (
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--paper)] text-[var(--teal)]">
                  <Users className="h-6 w-6" aria-hidden="true" />
                </span>
                <p className="gx-display mt-4 text-lg font-medium">{hasFilters ? "No managers match your filters" : "No alumni managers yet"}</p>
                <p className="mt-1 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
                  {hasFilters ? "Try a different name, or clear your filters to see everyone." : "Add your first alumni manager to get your alumni team started."}
                </p>
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-5 inline-flex min-h-11 items-center rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50"
                  >
                    Clear filters
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden="true" /> Add alumni manager
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {!loadError && totalPages > 1 && (
          <nav aria-label="Pagination" className="flex flex-col gap-3 border-t border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm text-[var(--ink-soft)]">
              Page <span className="font-semibold text-[var(--ink)]">{page}</span> of <span className="font-semibold text-[var(--ink)]">{totalPages}</span>
              {" · "}
              {totalUsers} managers
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page === 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                className="min-h-11 rounded-full border border-[var(--line)] px-5 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page === totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                className="min-h-11 rounded-full border border-[var(--line)] px-5 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </nav>
        )}
      </section>

      <AddUserModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={() => fetchManagers(true)} />

      {/* Deactivate confirmation */}
      <dialog
        ref={dialogRef}
        aria-labelledby="deactivate-title"
        aria-describedby="deactivate-desc"
        onCancel={(e) => {
          if (deactivating) e.preventDefault();
        }}
        onClose={() => {
          if (!deactivating) setPendingDeactivate(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[#14213D]/55 backdrop:backdrop-blur-sm"
      >
        {pendingDeactivate && (
          <div className="p-6 sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <XCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="deactivate-title" className="gx-display mt-5 text-2xl font-medium">Deactivate {pendingDeactivate.name}?</h2>
            <p id="deactivate-desc" className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
              Their account will be marked inactive. You can reactivate it at any time.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                disabled={deactivating}
                onClick={() => setPendingDeactivate(null)}
                className="min-h-11 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deactivating}
                onClick={() => applyStatus(pendingDeactivate.id, false)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70"
              >
                {deactivating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {deactivating ? "Deactivating…" : "Deactivate account"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}