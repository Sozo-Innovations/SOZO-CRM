import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Shield,
  TrendingUp,
  XCircle,
} from "lucide-react";
import { adminApi } from "../../lib/api";
import { toast } from "sonner";

type Manager = {
  name: string;
  gxId?: string;
  email?: string;
  phone?: string;
  role?: string;
  isActive: boolean;
};
type Analytics = {
  activeSince?: string;
  alumniApproved?: number;
  requestsHandled?: number;
  approvalEfficiency?: number;
  weeklyCompleted?: number;
  weeklyTarget?: number;
  weeklyProgress?: number;
};

const clampPercent = (n: number) => Math.max(0, Math.min(100, n));

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

const roleLabel = (role?: string) =>
  role ? role.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "N/A";

function ProgressBar({ value, label }: { value: number; label: string }) {
  const pct = clampPercent(value);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="h-2 w-full overflow-hidden rounded-full bg-[var(--paper)]"
    >
      <div className="h-full rounded-full bg-[var(--teal)] motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function AlumniManagerDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [manager, setManager] = useState<Manager | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [analyticsFailed, setAnalyticsFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [toggling, setToggling] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);
  const latestRequest = useRef(0);

  // quiet = refresh in the background without replacing the page with a skeleton
  const fetchData = useCallback(
    async (quiet = false) => {
      if (!id) return;
      const requestId = ++latestRequest.current;
      if (!quiet) setLoading(true);
      setLoadError("");
      try {
        const [managerResult, analyticsResult] = await Promise.allSettled([
          adminApi.alumniManagers.getById(id),
          adminApi.alumniManagers.getAnalytics(id),
        ]);
        if (requestId !== latestRequest.current) return; // a newer request replaced this one

        if (managerResult.status === "rejected") throw managerResult.reason;
        const managerRes: any = managerResult.value;
        setManager((managerRes.data || managerRes) ?? null);

        if (analyticsResult.status === "fulfilled") {
          const analyticsRes: any = analyticsResult.value;
          setAnalytics(analyticsRes.data || analyticsRes);
          setAnalyticsFailed(false);
        } else {
          console.error("Failed to fetch manager analytics:", analyticsResult.reason);
          setAnalyticsFailed(true);
        }
      } catch (err) {
        console.error("Failed to fetch manager details:", err);
        if (requestId !== latestRequest.current) return;
        setLoadError("We couldn't load this profile. Please try again.");
        toast.error("Failed to load details");
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmingDeactivate && !dialog.open) dialog.showModal();
    if (!confirmingDeactivate && dialog.open) dialog.close();
  }, [confirmingDeactivate]);

  const applyStatus = async (nextActive: boolean) => {
    if (!id) return;
    setToggling(true);
    try {
      await adminApi.alumniManagers.updateStatus(id, nextActive);
      toast.success(`Alumni Manager ${nextActive ? "activated" : "deactivated"} successfully`);
      setConfirmingDeactivate(false);
      await fetchData(true);
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    } finally {
      setToggling(false);
    }
  };

  const handleStatusClick = () => {
    if (!manager || toggling) return;
    if (manager.isActive) setConfirmingDeactivate(true); // deactivating asks first
    else applyStatus(true);
  };

  const styleBlock = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
      .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
      .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
      .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
    `}</style>
  );

  if (loading) {
    return (
      <div className="gx-root space-y-8" aria-busy="true" role="status" aria-label="Loading profile">
        {styleBlock}
        <div className="h-24 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-96 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
          <div className="space-y-6 lg:col-span-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-40 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
              <div className="h-40 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
            </div>
            <div className="h-64 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !manager) {
    return (
      <div className="gx-root text-[var(--ink)]">
        {styleBlock}
        <div role={loadError ? "alert" : undefined} className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="gx-display text-2xl font-medium">{loadError ? "Profile didn’t load" : "Manager not found"}</h1>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              {loadError || "This alumni manager may have been removed, or the link is incorrect."}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {loadError && (
              <button
                type="button"
                onClick={() => fetchData()}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
              </button>
            )}
            <Link
              to="/alumni-managers"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to list
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const weeklyCompleted = analytics?.weeklyCompleted ?? 0;
  const weeklyTarget = analytics?.weeklyTarget ?? 0;
  const weeklyRemaining = Math.max(weeklyTarget - weeklyCompleted, 0);

  const contactRows = [
    {
      label: "Email address",
      icon: Mail,
      value: manager.email ? (
        <a href={`mailto:${manager.email}`} className="break-words hover:underline">{manager.email}</a>
      ) : (
        "N/A"
      ),
    },
    {
      label: "Phone number",
      icon: Phone,
      value: manager.phone ? (
        <a href={`tel:${manager.phone}`} className="hover:underline">{manager.phone}</a>
      ) : (
        "N/A"
      ),
    },
    { label: "System role", icon: Shield, value: roleLabel(manager.role) },
    {
      label: "Active since",
      icon: Calendar,
      value: analytics?.activeSince
        ? new Date(analytics.activeSince).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "N/A",
    },
  ];

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]">
      {styleBlock}

      {/* Header */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
          </button>
          <p className="mt-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Alumni manager</p>
          <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">{manager.name}</h1>
          <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">Profile and performance analytics.</p>
        </div>
        <button
          type="button"
          onClick={handleStatusClick}
          disabled={toggling}
          className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
            manager.isActive
              ? "border border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
              : "bg-[var(--teal)] text-white hover:bg-[#0B5C56]"
          }`}
        >
          {toggling ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : manager.isActive ? (
            <XCircle className="h-4 w-4" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          )}
          {manager.isActive ? "Deactivate account" : "Activate account"}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile card */}
        <section aria-label="Profile" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
          <div className="flex flex-col items-center text-center">
            <span className="gx-display grid h-20 w-20 place-items-center rounded-3xl bg-[var(--teal-tint)] text-3xl font-medium text-[var(--teal)]" aria-hidden="true">
              {initials(manager.name)}
            </span>
            <h2 className="gx-display mt-4 text-2xl font-medium">{manager.name}</h2>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {manager.gxId && (
                <span className="rounded-full bg-[var(--paper)] px-3 py-1 font-mono text-xs font-semibold">{manager.gxId}</span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  manager.isActive ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${manager.isActive ? "bg-[var(--teal)]" : "bg-[var(--ink-soft)]"}`} aria-hidden="true" />
                {manager.isActive ? "Active" : "Inactive"}
              </span>
            </div>
          </div>

          <dl className="mt-6 space-y-4 border-t border-[var(--line)] pt-6">
            {contactRows.map(({ label, icon: Icon, value }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--paper)] text-[var(--teal)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <dt className="text-xs font-semibold text-[var(--ink-soft)]">{label}</dt>
                  <dd className="mt-0.5 text-sm font-semibold">{value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </section>

        {/* Analytics */}
        <div className="space-y-6 lg:col-span-2">
          {analyticsFailed && (
            <div role="alert" className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700 sm:flex-row sm:items-center sm:justify-between">
              <span>Analytics couldn’t be loaded, so the numbers below may be incomplete.</span>
              <button
                type="button"
                onClick={() => fetchData(true)}
                className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-rose-300 px-4 font-semibold transition hover:bg-white"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
              </button>
            </div>
          )}

          <section aria-label="Totals" className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-soft)]">Lifetime</span>
              </div>
              <p className="gx-display mt-5 text-4xl font-medium tabular-nums">{analytics?.alumniApproved || 0}</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ink-soft)]">Alumni approved</p>
            </article>

            <article className="rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="gx-display mt-5 text-4xl font-medium tabular-nums">{analytics?.requestsHandled || 0}</p>
              <p className="mt-1 text-sm font-semibold text-[var(--ink-soft)]">Requests handled</p>
            </article>
          </section>

          <section aria-labelledby="performance-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <TrendingUp className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 id="performance-title" className="gx-display text-2xl font-medium">Performance overview</h2>
            </div>

            <div className="mt-6 space-y-5">
              <div className="rounded-2xl bg-[var(--paper)] p-5">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold">Approval efficiency</span>
                  <span className="gx-display text-2xl font-medium tabular-nums text-[var(--teal)]">{analytics?.approvalEfficiency ?? 0}%</span>
                </div>
                <div className="rounded-full bg-white">
                  <ProgressBar value={analytics?.approvalEfficiency || 0} label="Approval efficiency" />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[var(--line)] p-5">
                  <p className="text-sm font-semibold text-[var(--ink-soft)]">Weekly target</p>
                  <p className="gx-display mt-1 text-3xl font-medium tabular-nums">
                    {weeklyCompleted} <span className="text-[var(--ink-soft)]">/ {weeklyTarget}</span>
                  </p>
                  <div className="mt-4">
                    <ProgressBar value={analytics?.weeklyProgress || 0} label="Weekly target progress" />
                  </div>
                  <p className="mt-2 text-xs text-[var(--ink-soft)]">{analytics?.weeklyProgress ?? 0}% complete</p>
                </div>

                <div className="rounded-2xl border border-[var(--line)] p-5">
                  <p className="text-sm font-semibold text-[var(--ink-soft)]">Remaining this week</p>
                  <p className="gx-display mt-1 text-3xl font-medium tabular-nums">{weeklyRemaining}</p>
                  <p className="mt-4 text-xs leading-5 text-[var(--ink-soft)]">
                    {weeklyTarget > 0 && weeklyRemaining === 0 ? "Weekly target reached." : "Left to reach this week’s target."}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Deactivate confirmation */}
      <dialog
        ref={dialogRef}
        aria-labelledby="deactivate-title"
        aria-describedby="deactivate-desc"
        onCancel={(e) => {
          if (toggling) e.preventDefault();
        }}
        onClose={() => {
          if (!toggling) setConfirmingDeactivate(false);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[#14213D]/55 backdrop:backdrop-blur-sm"
      >
        {confirmingDeactivate && (
          <div className="p-6 sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <XCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="deactivate-title" className="gx-display mt-5 text-2xl font-medium">Deactivate {manager.name}?</h2>
            <p id="deactivate-desc" className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
              Their account will be marked inactive. You can reactivate it from this page at any time.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                disabled={toggling}
                onClick={() => setConfirmingDeactivate(false)}
                className="min-h-11 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={toggling}
                onClick={() => applyStatus(false)}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70"
              >
                {toggling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {toggling ? "Deactivating…" : "Deactivate account"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}