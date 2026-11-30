import { useCallback, useEffect, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import { AlertCircle, CheckCircle2, Clock, Headset, Loader2, PhoneCall, RefreshCw, XCircle } from "lucide-react";
import { adminApi } from "../../lib/api";

// Field names below (`intrested`, `notIntrested`) match the API response exactly, typos included.
type Telecaller = {
  name?: string;
  stats?: {
    totalCalls?: number;
    intrested?: number;
    notIntrested?: number;
    callAgain?: number;
    target?: { achievedPercent?: number };
  };
};
type TelecallerData = {
  telecallers?: Telecaller[];
  leaderboard?: Telecaller[];
  target?: { achievedPercent?: number; dailyTargetCalls?: number };
};

const clampPercent = (n: number) => Math.max(0, Math.min(100, n));

function ProgressRing({ percent, label }: { percent: number; label: string }) {
  const reduceMotion = useReducedMotion();
  const size = 168;
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clampPercent(percent) / 100);

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#F7F4EE" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#0F766E"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={reduceMotion ? undefined : { transition: "stroke-dashoffset 800ms ease-out" }}
        />
      </svg>
      <span className="gx-display absolute inset-0 grid place-items-center text-4xl font-medium tabular-nums" aria-hidden="true">
        {Math.round(percent)}%
      </span>
    </div>
  );
}

export function TelecallerStatsPage() {
  const [data, setData] = useState<TelecallerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const fetchTelecallers = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res: any = await adminApi.telecallers.list();
      setData(res.data || null);
    } catch (err) {
      console.error("Failed to fetch telecallers:", err);
      setLoadError("We couldn't load telecaller stats. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTelecallers();
  }, [fetchTelecallers]);

  const totals = useMemo(() => {
    const list = data?.telecallers ?? [];
    const sum = (pick: (t: Telecaller) => number | undefined) => list.reduce((acc, t) => acc + (pick(t) || 0), 0);
    return {
      totalCalls: sum((t) => t.stats?.totalCalls),
      interested: sum((t) => t.stats?.intrested),
      notInterested: sum((t) => t.stats?.notIntrested),
      callAgain: sum((t) => t.stats?.callAgain),
    };
  }, [data]);

  const share = (value: number) => (totals.totalCalls > 0 ? `${Math.round((value / totals.totalCalls) * 100)}% of calls` : "No calls yet");

  const kpis = [
    { label: "Total calls", value: totals.totalCalls, note: "Across all telecallers", icon: PhoneCall },
    { label: "Interested", value: totals.interested, note: share(totals.interested), icon: CheckCircle2 },
    { label: "Not interested", value: totals.notInterested, note: share(totals.notInterested), icon: XCircle },
    { label: "Call again", value: totals.callAgain, note: share(totals.callAgain), icon: Clock },
  ];

  const targetPercent = data?.target?.achievedPercent || 0;
  const dailyTarget = data?.target?.dailyTargetCalls;
  const leaderboard = data?.leaderboard ?? [];

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]" aria-busy={loading}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Calling</p>
        <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">Telecaller analytics</h1>
        <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
          See how calls are going and how many turn into interested leads.
        </p>
      </header>

      {loadError ? (
        <div role="alert" className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="gx-display text-xl font-medium">Stats didn’t load</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={fetchTelecallers}
            disabled={loading}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            Try again
          </button>
        </div>
      ) : (
        <>
          <section aria-label="Call totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map(({ label, value, note, icon: Icon }) => (
              <article key={label} className="rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-5 text-sm font-semibold text-[var(--ink-soft)]">{label}</p>
                {loading ? (
                  <div className="mt-2 h-9 w-20 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
                ) : (
                  <p className="gx-display mt-1 text-3xl font-medium tabular-nums">{value.toLocaleString("en-IN")}</p>
                )}
                <p className="mt-1 text-xs text-[var(--ink-soft)]">{loading ? "\u00A0" : note}</p>
              </article>
            ))}
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Leaderboard */}
            <section aria-labelledby="leaderboard-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
              <h2 id="leaderboard-title" className="gx-display text-2xl font-medium">Weekly leaderboard</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">Telecallers ranked by their results this week.</p>

              <div className="mt-6">
                {loading ? (
                  <div className="space-y-3">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="h-[76px] rounded-2xl bg-[var(--paper)] motion-safe:animate-pulse" />
                    ))}
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-6 py-12 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--teal)]">
                      <Headset className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <p className="gx-display mt-4 text-lg font-medium">No telecallers yet</p>
                    <p className="mt-1 max-w-xs text-sm leading-6 text-[var(--ink-soft)]">Rankings will appear once your telecallers start logging calls.</p>
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {leaderboard.map((tc, i) => {
                      const achieved = tc.stats?.target?.achievedPercent || 0;
                      return (
                        <li key={`${tc.name ?? "tc"}-${i}`} className="flex items-center gap-4 rounded-2xl border border-[var(--line)] p-4 transition-colors hover:bg-[var(--paper)]/60">
                          <span
                            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums ${i === 0 ? "bg-[var(--amber)] text-[var(--ink)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}
                          >
                            <span className="sr-only">Rank </span>
                            {i + 1}
                          </span>
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold uppercase text-[var(--teal)]" aria-hidden="true">
                            {tc.name ? tc.name[0] : "?"}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{tc.name || "Unknown"}</p>
                            <p className="text-xs tabular-nums text-[var(--ink-soft)]">{(tc.stats?.totalCalls || 0).toLocaleString("en-IN")} calls</p>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper)]" aria-hidden="true">
                              <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${clampPercent(achieved)}%` }} />
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="gx-display text-xl font-medium tabular-nums text-[var(--teal)]">{achieved}%</p>
                            <p className="text-xs text-[var(--ink-soft)]">of target</p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </section>

            {/* Daily target */}
            <section aria-labelledby="target-title" className="flex flex-col rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
              <h2 id="target-title" className="gx-display text-2xl font-medium">Daily target</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">How close the team is to its daily call goal.</p>

              <div className="flex flex-1 flex-col items-center justify-center py-8">
                {loading ? (
                  <div className="h-[168px] w-[168px] rounded-full bg-[var(--paper)] motion-safe:animate-pulse" />
                ) : (
                  <ProgressRing percent={targetPercent} label={`Average completion ${Math.round(targetPercent)} percent of the daily target`} />
                )}
                <p className="mt-6 text-sm font-semibold">Average completion rate</p>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">
                  {dailyTarget ? `Target: ${dailyTarget.toLocaleString("en-IN")} calls per day` : "No daily target set"}
                </p>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}