import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, GraduationCap, Loader2, RefreshCw, Sparkles, Trash2, TrendingUp, Users } from "lucide-react";
import { adminApi, userApi } from "../../lib/api";

type Counsellor = {
  counsellorId?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  gxId?: string;
  studentsHandled?: number;
  performanceScore?: number;
  visaSuccess?: { visaSuccessCount?: number; visaTotal?: number; ratePercent?: number };
  avgProcessing?: { avgProcessingDays?: number };
};
type CounsellorData = {
  counsellors?: Counsellor[];
  topCounsellor?: Counsellor;
  overall?: {
    visaSuccess?: { ratePercent?: number };
    avgProcessing?: { avgProcessingDays?: number };
    satisfaction?: { available?: boolean; value?: number | string };
  };
};

const counsellorKey = (c: Counsellor) => c.counsellorId || c._id || "";

export function CounsellorPanelPage() {
  const [data, setData] = useState<CounsellorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  // UI-only gate. The delete endpoint must also enforce admin access on the server.
  const [isAdmin] = useState(() => {
    try {
      return localStorage.getItem("userRole") === "ADMIN";
    } catch {
      return false;
    }
  });

  const dialogRef = useRef<HTMLDialogElement>(null);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const fetchCounsellors = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res: any = await adminApi.counsellors.list();
      setData(res.data || null);
    } catch (err) {
      console.error("Failed to fetch counsellors:", err);
      setLoadError("We couldn't load counsellor data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCounsellors();
  }, [fetchCounsellors]);

  // Native <dialog> gives focus trapping, Escape-to-close and an inert background for free.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

  const openDelete = (c: Counsellor) => {
    setDeleteError("");
    setNotice("");
    setPendingDelete({ id: counsellorKey(c), name: c.name || "this counsellor" });
  };

  const confirmDelete = async () => {
    if (!pendingDelete?.id) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await userApi.deleteUser(pendingDelete.id);
      setNotice(`${pendingDelete.name} was deleted.`);
      setPendingDelete(null);
      fetchCounsellors();
    } catch (err) {
      console.error("Failed to delete counsellor:", err);
      setDeleteError("We couldn't delete this counsellor. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const view = useMemo(() => {
    const list = data?.counsellors ?? [];
    const overall = data?.overall;
    const average = (pick: (c: Counsellor) => number | undefined) =>
      list.length ? list.reduce((acc, c) => acc + (pick(c) || 0), 0) / list.length : 0;

    return {
      counsellors: [...list].sort((a, b) => (b.performanceScore || 0) - (a.performanceScore || 0)),
      totalStudents: list.reduce((acc, c) => acc + (c.studentsHandled || 0), 0),
      avgVisa: overall?.visaSuccess?.ratePercent ?? average((c) => c.visaSuccess?.ratePercent),
      avgDays: overall?.avgProcessing?.avgProcessingDays ?? average((c) => c.avgProcessing?.avgProcessingDays),
      satisfaction: overall?.satisfaction,
    };
  }, [data]);

  const topCounsellor = data?.topCounsellor;
  const satisfactionAvailable = !!view.satisfaction?.available;

  const kpis = [
    { label: "Students handled", value: view.totalStudents.toLocaleString("en-IN"), note: "Across all counsellors", icon: GraduationCap },
    { label: "Visa success", value: `${Number(view.avgVisa).toFixed(1)}%`, note: "Approved visa cases", icon: CheckCircle2 },
    { label: "Avg processing", value: `${Number(view.avgDays).toFixed(1)} days`, note: "From start to decision", icon: Clock },
    {
      label: "Satisfaction",
      value: satisfactionAvailable ? String(view.satisfaction?.value) : "N/A",
      note: satisfactionAvailable ? "Student feedback score" : "Not enough feedback yet",
      icon: TrendingUp,
    },
  ];

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]" aria-busy={loading}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Counselling</p>
        <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">Counsellor panel</h1>
        <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
          Review how each counsellor is performing and how their students are progressing.
        </p>
      </header>

      {notice && (
        <p role="status" className="rounded-xl border border-[var(--teal)]/20 bg-[var(--teal-tint)] px-4 py-3 text-sm">
          {notice}
        </p>
      )}

      {loadError ? (
        <div role="alert" className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="gx-display text-xl font-medium">Counsellor data didn’t load</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={fetchCounsellors}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            Try again
          </button>
        </div>
      ) : (
        <>
          <section aria-label="Overall performance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map(({ label, value, note, icon: Icon }) => (
              <article key={label} className="rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-5 text-sm font-semibold text-[var(--ink-soft)]">{label}</p>
                {loading ? (
                  <div className="mt-2 h-9 w-24 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
                ) : (
                  <p className="gx-display mt-1 text-3xl font-medium tabular-nums">{value}</p>
                )}
                <p className="mt-1 text-xs text-[var(--ink-soft)]">{loading ? "\u00A0" : note}</p>
              </article>
            ))}
          </section>

          {!loading && topCounsellor && (
            <section aria-labelledby="top-title" className="relative overflow-hidden rounded-3xl bg-[var(--ink)] p-6 text-white sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" aria-hidden="true" />
              <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--amber)]">
                    <Sparkles className="h-4 w-4" aria-hidden="true" /> Top counsellor
                  </p>
                  <h2 id="top-title" className="gx-display mt-2 text-3xl font-medium">{topCounsellor.name}</h2>
                  <p className="mt-1 text-sm text-white/70">
                    {[topCounsellor.email, topCounsellor.gxId].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <dl className="flex gap-8">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-white/60">Students</dt>
                    <dd className="gx-display mt-1 text-3xl font-medium tabular-nums">{topCounsellor.studentsHandled || 0}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-white/60">Score</dt>
                    <dd className="gx-display mt-1 text-3xl font-medium tabular-nums text-[var(--amber)]">
                      {Number(topCounsellor.performanceScore || 0).toFixed(1)}
                    </dd>
                  </div>
                </dl>
              </div>
            </section>
          )}

          <section aria-labelledby="list-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
            <h2 id="list-title" className="gx-display text-2xl font-medium">Counsellor performance</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">Ranked by performance score, highest first.</p>

            <div className="mt-6">
              {loading ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-24 rounded-2xl bg-[var(--paper)] motion-safe:animate-pulse" />
                  ))}
                </div>
              ) : view.counsellors.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-6 py-14 text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--teal)]">
                    <Users className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="gx-display mt-4 text-lg font-medium">No counsellors yet</p>
                  <p className="mt-1 max-w-xs text-sm leading-6 text-[var(--ink-soft)]">Counsellors will appear here once they’re added to your workspace.</p>
                </div>
              ) : (
                <ol className="space-y-3">
                  {view.counsellors.map((c, i) => {
                    const days = c.avgProcessing?.avgProcessingDays;
                    const visaTotal = c.visaSuccess?.visaTotal || 0;
                    return (
                      <li
                        key={counsellorKey(c) || `${c.name}-${i}`}
                        className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] p-4 transition-colors hover:bg-[var(--paper)]/60 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-4">
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${i === 0 ? "bg-[var(--amber)] text-[var(--ink)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>
                            <span className="sr-only">Rank </span>
                            {i + 1}
                          </span>
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold uppercase text-[var(--teal)]" aria-hidden="true">
                            {c.name ? c.name[0] : "?"}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{c.name || "Unknown"}</p>
                            <p className="truncate text-xs text-[var(--ink-soft)]">
                              {c.email || "No email"}
                              {c.phone ? ` · ${c.phone}` : ""}
                            </p>
                            <p className="text-xs font-semibold text-[var(--teal)]">{c.studentsHandled || 0} students handled</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-4 lg:justify-end lg:gap-8">
                          <dl className="grid grid-cols-3 gap-5 sm:gap-8 lg:text-right">
                            <div>
                              <dt className="text-xs text-[var(--ink-soft)]">Visa success</dt>
                              <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                                {c.visaSuccess?.visaSuccessCount || 0} / {visaTotal}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-xs text-[var(--ink-soft)]">Avg. processing</dt>
                              <dd className="mt-0.5 text-sm font-semibold tabular-nums">{days ? `${days} days` : "—"}</dd>
                            </div>
                            <div>
                              <dt className="text-xs text-[var(--ink-soft)]">Performance</dt>
                              <dd className="gx-display mt-0.5 text-xl font-medium tabular-nums text-[var(--teal)]">
                                {Number(c.performanceScore || 0).toFixed(1)}
                              </dd>
                            </div>
                          </dl>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openDelete(c)}
                              aria-label={`Delete ${c.name || "counsellor"}`}
                              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-rose-600 transition hover:bg-rose-50"
                            >
                              <Trash2 className="h-5 w-5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </section>
        </>
      )}

      {/* Delete confirmation */}
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        onCancel={(e) => {
          if (deleting) e.preventDefault();
        }}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[#14213D]/55 backdrop:backdrop-blur-sm"
      >
        {pendingDelete && (
          <div className="p-6 sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <Trash2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="delete-title" className="gx-display mt-5 text-2xl font-medium">Delete {pendingDelete.name}?</h2>
            <p id="delete-desc" className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
              This permanently removes the counsellor’s account. This action can’t be undone.
            </p>
            {deleteError && (
              <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {deleteError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                autoFocus
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="min-h-11 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={confirmDelete}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {deleting ? "Deleting…" : "Delete counsellor"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}