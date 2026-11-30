import { useMemo, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Table2, UsersRound } from "lucide-react";

type AgentRow = { name: string; leads: number; converted: number };
type SeriesKey = "leads" | "converted";
type Range = "This month" | "Last month" | "This quarter";

type Props = {
  data?: AgentRow[];
  range?: Range;
  onRangeChange?: (range: Range) => void;
};

/* Same tokens as the landing page, so the dashboard and marketing site feel like one product. */
const C = {
  ink: "#14213D",
  inkSoft: "#4B5566",
  paper: "#F7F4EE",
  line: "#E4DED3",
  teal: "#0F766E",
  tealTint: "#E3F1EE",
};

const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: "leads", label: "Total leads", color: C.ink },
  { key: "converted", label: "Converted", color: C.teal },
];

const RANGES: Range[] = ["This month", "Last month", "This quarter"];

const rootStyle = {
  fontFamily: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as CSSProperties;
const displayStyle = {
  fontFamily: "'Fraunces', Georgia, serif",
  letterSpacing: "-0.02em",
} as CSSProperties;

const rate = (converted: number, leads: number) =>
  leads > 0 ? Math.round((converted / leads) * 100) : 0;

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  const row: AgentRow = payload[0].payload;
  return (
    <div
      className="rounded-2xl border bg-white p-3.5 text-sm shadow-xl"
      style={{ borderColor: C.line, color: C.ink }}
    >
      <p className="font-semibold">{label}</p>
      <dl className="mt-2 space-y-1">
        <div className="flex items-center justify-between gap-6">
          <dt className="flex items-center gap-2" style={{ color: C.inkSoft }}>
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C.ink }} />
            Total leads
          </dt>
          <dd className="font-semibold">{row.leads}</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="flex items-center gap-2" style={{ color: C.inkSoft }}>
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: C.teal }} />
            Converted
          </dt>
          <dd className="font-semibold">{row.converted}</dd>
        </div>
      </dl>
      <p
        className="mt-2.5 border-t pt-2 text-xs font-semibold"
        style={{ borderColor: C.line, color: C.teal }}
      >
        {rate(row.converted, row.leads)}% conversion rate
      </p>
    </div>
  );
}

export function AgentPerformanceChart({ data = [], range, onRangeChange }: Props) {
  const reduceMotion = useReducedMotion();
  const [localRange, setLocalRange] = useState<Range>("This month");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({ leads: true, converted: true });

  const activeRange = range ?? localRange;
  const selectRange = (next: Range) => {
    setLocalRange(next);
    onRangeChange?.(next);
  };

  // Ranked by leads, highest first, so the strongest agents read left to right.
  const rows = useMemo(
    () => (Array.isArray(data) ? [...data].sort((a, b) => b.leads - a.leads) : []),
    [data],
  );
  const totals = useMemo(() => {
    const leads = rows.reduce((sum, r) => sum + (r.leads || 0), 0);
    const converted = rows.reduce((sum, r) => sum + (r.converted || 0), 0);
    return { leads, converted, rate: rate(converted, leads) };
  }, [rows]);

  const toggleSeries = (key: SeriesKey) =>
    setVisible((current) => {
      // Keep at least one series on so the chart never goes blank.
      const next = { ...current, [key]: !current[key] };
      return next.leads || next.converted ? next : current;
    });

  const top = rows[0];
  const summary = top
    ? `Bar chart of leads and conversions for ${rows.length} agents. ${top.name} has the most leads with ${top.leads}. The team converted ${totals.converted} of ${totals.leads} leads, a ${totals.rate}% rate.`
    : "No agent data yet.";

  return (
    <section
      className="rounded-[28px] border bg-white p-5 shadow-[0_30px_80px_-45px_rgba(20,33,61,0.35)] sm:p-7"
      style={{ ...rootStyle, borderColor: C.line, color: C.ink }}
      aria-labelledby="agent-performance-title"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 id="agent-performance-title" className="text-2xl font-medium" style={displayStyle}>
            Agent performance
          </h2>
          <p className="mt-1 text-sm leading-6" style={{ color: C.inkSoft }}>
            See which agents bring in leads and turn them into students.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Time range"
            className="inline-flex rounded-full border p-1"
            style={{ borderColor: C.line, background: C.paper }}
          >
            {RANGES.map((option) => {
              const selected = option === activeRange;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => selectRange(option)}
                  className="min-h-11 rounded-full px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F766E]/25"
                  style={selected ? { background: C.ink, color: "#fff" } : { color: C.inkSoft }}
                >
                  {option}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-200 hover:bg-[#F7F4EE] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F766E]/25"
            style={{ borderColor: C.line }}
          >
            {view === "chart" ? (
              <Table2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            )}
            {view === "chart" ? "View as table" : "View as chart"}
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <dl className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          { label: "Leads this period", value: totals.leads.toLocaleString("en-IN"), tone: C.paper },
          { label: "Converted", value: totals.converted.toLocaleString("en-IN"), tone: C.paper },
          { label: "Conversion rate", value: `${totals.rate}%`, tone: C.tealTint },
        ].map((item) => (
          <div key={item.label} className="rounded-2xl px-4 py-3.5" style={{ background: item.tone }}>
            <dt className="text-xs font-semibold" style={{ color: C.inkSoft }}>
              {item.label}
            </dt>
            <dd className="mt-1 text-3xl font-medium" style={displayStyle}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Series toggles (double as the legend) */}
      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Show or hide series">
        {SERIES.map((series) => {
          const on = visible[series.key];
          return (
            <button
              key={series.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggleSeries(series.key)}
              className="inline-flex min-h-11 items-center gap-2.5 rounded-full border px-4 text-sm font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F766E]/25"
              style={{
                borderColor: on ? series.color : C.line,
                color: on ? C.ink : C.inkSoft,
                background: on ? C.paper : "#fff",
              }}
            >
              <span
                className="h-3 w-3 rounded-[4px]"
                style={{ background: on ? series.color : "transparent", border: `2px solid ${series.color}` }}
                aria-hidden="true"
              />
              {series.label}
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="mt-4">
        {rows.length === 0 ? (
          <div
            className="flex h-[300px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed px-6 text-center"
            style={{ borderColor: C.line, background: C.paper }}
          >
            <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: C.tealTint, color: C.teal }}>
              <UsersRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="text-base font-semibold">No agent activity for this period</p>
            <p className="max-w-sm text-sm leading-6" style={{ color: C.inkSoft }}>
              Assign leads to your agents and their results will show up here.
            </p>
          </div>
        ) : view === "chart" ? (
          <div role="img" aria-label={summary}>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 4 }} barGap={6} barCategoryGap="22%">
                <CartesianGrid vertical={false} stroke={C.line} strokeDasharray="4 4" />
                <XAxis
                  dataKey="name"
                  interval={0}
                  tickMargin={10}
                  tickLine={false}
                  tick={{ fill: C.inkSoft, fontSize: 13 }}
                  axisLine={{ stroke: C.line }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: C.inkSoft, fontSize: 13 }}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: C.paper }} />
                {SERIES.map((series) => (
                  <Bar
                    key={series.key}
                    dataKey={series.key}
                    name={series.label}
                    fill={series.color}
                    hide={!visible[series.key]}
                    radius={[8, 8, 0, 0]}
                    maxBarSize={36}
                    isAnimationActive={!reduceMotion}
                    animationDuration={450}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: C.line }}>
            <table className="w-full min-w-[420px] text-left text-sm">
              <caption className="sr-only">Leads and conversions by agent, ranked by leads</caption>
              <thead style={{ background: C.paper, color: C.inkSoft }}>
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Agent</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Leads</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Converted</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Rate</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.name} className="border-t" style={{ borderColor: C.line }}>
                    <th scope="row" className="px-4 py-3.5 font-semibold">{row.name}</th>
                    <td className="px-4 py-3.5 text-right tabular-nums">{row.leads}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums">{row.converted}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums" style={{ color: C.teal }}>
                      {rate(row.converted, row.leads)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}