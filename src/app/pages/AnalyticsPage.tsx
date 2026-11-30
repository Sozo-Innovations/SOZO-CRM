import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import {
  AlertCircle,
  BarChart3,
  Calendar,
  Download,
  Globe,
  Loader2,
  RefreshCw,
  Table2,
  TrendingUp,
  UserMinus,
  Users,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { adminApi } from "../../lib/api";

type LeadsPoint = { month: string; leads: number; conversions: number };
type ChartsResponse = {
  leadsVsConversions?: LeadsPoint[];
  latestRevenue?: { revenue: number }[];
  countryWiseApplications?: { name?: string; value?: number }[];
  visaApprovalRate?: { name: string; value: number }[];
  activeStudents?: { count: number }[];
  dropOffRate?: { stage: string; rate: number }[];
};

// Same tokens as the landing page. Move these to a global stylesheet / index.html
// once both pages share a layout, so the font import isn't duplicated.
const INK = "#14213D";
const AMBER = "#F2B544";
const LINE = "#E4DED3";
const INK_SOFT = "#4B5566";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function AnalyticsPage() {
  const reduceMotion = useReducedMotion();
  const [chartData, setChartData] = useState<ChartsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [showTable, setShowTable] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await adminApi.dashboard.getCharts();
      setChartData((res as { data: ChartsResponse }).data);
    } catch (err) {
      console.error("Failed to fetch analytics:", err);
      setLoadError("We couldn't load your analytics. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleExport = async () => {
    setIsExporting(true);
    setExportError("");
    try {
      const blob = await adminApi.dashboard.exportCharts();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Business_Analytics_Export.csv";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Export failed:", err);
      setExportError("We couldn't export the report. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  const derived = useMemo(() => {
    const d = chartData ?? {};
    const leadsVsConversions = d.leadsVsConversions ?? [];
    const revenue = d.latestRevenue ?? [];
    const visa = d.visaApprovalRate ?? [];
    const active = d.activeStudents ?? [];
    const dropOff = d.dropOffRate ?? [];

    const countries = (d.countryWiseApplications ?? [])
      .map((c) => ({ name: c.name || "Unknown", value: c.value || 0 }))
      .sort((a, b) => b.value - a.value);
    const countryTotal = countries.reduce((sum, c) => sum + c.value, 0);

    const totalLeads = leadsVsConversions.reduce((s, p) => s + (p.leads || 0), 0);
    const totalConversions = leadsVsConversions.reduce((s, p) => s + (p.conversions || 0), 0);

    return {
      leadsVsConversions,
      countries,
      countryTotal,
      maxCountry: Math.max(...countries.map((c) => c.value), 1),
      conversionRate: totalLeads > 0 ? (totalConversions / totalLeads) * 100 : null,
      revenue: revenue.length ? revenue[revenue.length - 1].revenue : null,
      approvedVisa: visa.length ? visa.find((v) => v.name === "Approved")?.value ?? 0 : null,
      activeStudents: active.length ? active[active.length - 1].count : null,
      dropOff: dropOff.length ? dropOff.find((x) => x.stage === "Lead")?.rate ?? 0 : null,
    };
  }, [chartData]);

  const kpis = [
    { title: "Latest revenue", value: derived.revenue === null ? "—" : inr(derived.revenue), note: "Most recent month", icon: TrendingUp },
    { title: "Visa approval rate", value: derived.approvedVisa === null ? "—" : `${derived.approvedVisa}%`, note: "Of decided cases", icon: Globe },
    { title: "Active students", value: derived.activeStudents === null ? "—" : derived.activeStudents.toLocaleString("en-IN"), note: "Currently in your pipeline", icon: Users },
    { title: "Lead drop-off", value: derived.dropOff === null ? "—" : `${derived.dropOff}%`, note: "At the lead stage", icon: UserMinus },
  ];

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]" aria-busy={loading}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      {/* Header */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Analytics</p>
          <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">Business analytics</h1>
          <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
            See how your pipeline, applications, and revenue are moving.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--ink-soft)]">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Monthly view
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={isExporting}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[#263653] disabled:cursor-wait disabled:opacity-60"
          >
            {isExporting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            {isExporting ? "Exporting…" : "Export report"}
          </button>
        </div>
      </header>

      {exportError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {exportError}
        </p>
      )}

      {loadError ? (
        <div role="alert" className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <p className="gx-display text-xl font-medium">Analytics didn’t load</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
          </div>
          <button
            type="button"
            onClick={fetchAnalytics}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
          </button>
        </div>
      ) : (
        <>
          {/* KPI row */}
          <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map(({ title, value, note, icon: Icon }) => (
              <article key={title} className="rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-5 text-sm font-semibold text-[var(--ink-soft)]">{title}</p>
                {loading ? (
                  <div className="mt-2 h-9 w-28 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
                ) : (
                  <p className="gx-display mt-1 text-3xl font-medium tabular-nums">{value}</p>
                )}
                <p className="mt-1 text-xs text-[var(--ink-soft)]">{note}</p>
              </article>
            ))}
          </section>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Leads vs conversions */}
            <section aria-labelledby="leads-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8 lg:col-span-2">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 id="leads-title" className="gx-display text-2xl font-medium">Leads vs conversions</h2>
                  <p className="mt-1 text-sm text-[var(--ink-soft)]">
                    {derived.conversionRate === null
                      ? "Monthly comparison"
                      : `${derived.conversionRate.toFixed(1)}% of leads converted overall`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <Legend color={INK} label="Leads" />
                  <Legend color={AMBER} label="Conversions" />
                  {derived.leadsVsConversions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowTable((v) => !v)}
                      aria-pressed={showTable}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm font-semibold transition hover:border-[var(--ink)]/40"
                    >
                      {showTable ? <BarChart3 className="h-4 w-4" aria-hidden="true" /> : <Table2 className="h-4 w-4" aria-hidden="true" />}
                      {showTable ? "View chart" : "View table"}
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-8 h-80 w-full">
                {loading ? (
                  <div className="h-full w-full rounded-2xl bg-[var(--paper)] motion-safe:animate-pulse" />
                ) : derived.leadsVsConversions.length === 0 ? (
                  <EmptyState icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />} title="No lead data yet" text="Once leads start coming in, your monthly trend will appear here." />
                ) : showTable ? (
                  <div className="h-full overflow-auto rounded-2xl border border-[var(--line)]">
                    <table className="w-full text-left text-sm">
                      <caption className="sr-only">Leads and conversions by month</caption>
                      <thead className="sticky top-0 bg-[var(--paper)] text-[var(--ink-soft)]">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-semibold">Month</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Leads</th>
                          <th scope="col" className="px-4 py-3 text-right font-semibold">Conversions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)] tabular-nums">
                        {derived.leadsVsConversions.map((p) => (
                          <tr key={p.month}>
                            <th scope="row" className="px-4 py-3 font-semibold">{p.month}</th>
                            <td className="px-4 py-3 text-right">{p.leads}</td>
                            <td className="px-4 py-3 text-right">{p.conversions}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={derived.leadsVsConversions} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={4}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={LINE} />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: INK_SOFT }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: INK_SOFT }} allowDecimals={false} />
                      <Tooltip
                        cursor={{ fill: "#F7F4EE" }}
                        contentStyle={{ borderRadius: 16, border: `1px solid ${LINE}`, boxShadow: "0 20px 40px -20px rgba(20,33,61,0.35)", fontFamily: "inherit" }}
                      />
                      <Bar dataKey="leads" name="Leads" fill={INK} radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!reduceMotion} />
                      <Bar dataKey="conversions" name="Conversions" fill={AMBER} radius={[6, 6, 0, 0]} maxBarSize={36} isAnimationActive={!reduceMotion} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </section>

            {/* Country-wise applications */}
            <section aria-labelledby="country-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
              <h2 id="country-title" className="gx-display text-2xl font-medium">Applications by country</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">
                {derived.countryTotal > 0 ? `${derived.countryTotal.toLocaleString("en-IN")} applications in total` : "Where your students are applying"}
              </p>

              <div className="mt-8">
                {loading ? (
                  <div className="space-y-6">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="space-y-2">
                        <div className="h-4 w-2/3 rounded bg-[var(--paper)] motion-safe:animate-pulse" />
                        <div className="h-2 w-full rounded-full bg-[var(--paper)] motion-safe:animate-pulse" />
                      </div>
                    ))}
                  </div>
                ) : derived.countries.length === 0 ? (
                  <EmptyState icon={<Globe className="h-6 w-6" aria-hidden="true" />} title="No applications yet" text="Country trends will show up once applications are created." />
                ) : (
                  <ul className="space-y-6">
                    {derived.countries.map((country, i) => {
                      const share = derived.countryTotal > 0 ? Math.round((country.value / derived.countryTotal) * 100) : 0;
                      return (
                        <li key={`${country.name}-${i}`}>
                          <div className="mb-2 flex items-baseline justify-between gap-3">
                            <span className="text-sm font-semibold">{country.name}</span>
                            <span className="text-sm tabular-nums text-[var(--ink-soft)]">
                              <span className="font-semibold text-[var(--ink)]">{country.value}</span> · {share}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--paper)]" aria-hidden="true">
                            <div
                              className={`h-full rounded-full ${i === 0 ? "bg-[var(--teal)]" : "bg-[var(--teal)]/55"} ${reduceMotion ? "" : "transition-[width] duration-700 ease-out"}`}
                              style={{ width: `${Math.min(100, (country.value / derived.maxCountry) * 100)}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-soft)]">
      <span className="h-3 w-3 rounded-[4px]" style={{ backgroundColor: color }} aria-hidden="true" />
      {label}
    </span>
  );
}

function EmptyState({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex h-full min-h-48 w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper)] px-6 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--teal)]">{icon}</span>
      <p className="gx-display mt-4 text-lg font-medium">{title}</p>
      <p className="mt-1 max-w-xs text-sm leading-6 text-[var(--ink-soft)]">{text}</p>
    </div>
  );
}