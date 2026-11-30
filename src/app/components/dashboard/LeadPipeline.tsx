import { useMemo, type CSSProperties } from "react";
import { ArrowRight } from "lucide-react";

type Stage = {
  id?: string | number;
  name: string;
  count?: number;
};

type Props = {
  stages?: Stage[];
  onSelectStage?: (stage: Stage) => void;
  onViewDetails?: () => void;
};

/* Same tokens as the landing page, AgentPerformanceChart and FollowUpReminders. */
const C = {
  ink: "#14213D",
  inkSoft: "#4B5566",
  paper: "#F7F4EE",
  line: "#E4DED3",
  teal: "#0F766E",
  tealTint: "#E3F1EE",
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

const BAR_HEIGHT = 192; // px, plot area for the tallest bar

/* Blend navy -> teal across the stages so the pipeline reads as progress. */
const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const stageColor = (index: number, total: number) => {
  const t = total <= 1 ? 0 : index / (total - 1);
  const [r1, g1, b1] = hexToRgb(C.ink);
  const [r2, g2, b2] = hexToRgb(C.teal);
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(r1, r2)}, ${mix(g1, g2)}, ${mix(b1, b2)})`;
};

export function LeadPipeline({ stages = [], onSelectStage, onViewDetails }: Props) {
  const list = useMemo(() => (Array.isArray(stages) ? stages : []), [stages]);
  const maxCount = Math.max(0, ...list.map((s) => s.count || 0)) || 1;
  const total = useMemo(() => list.reduce((sum, s) => sum + (s.count || 0), 0), [list]);

  const summary =
    list.length > 0
      ? `Lead pipeline: ${list.map((s) => `${s.name} ${s.count || 0}`).join(", ")}.`
      : "No leads in the pipeline.";

  return (
    <section
      className="rounded-[28px] border bg-white p-5 shadow-[0_30px_80px_-45px_rgba(20,33,61,0.35)] sm:p-7"
      style={{ ...rootStyle, borderColor: C.line, color: C.ink }}
      aria-labelledby="lead-pipeline-title"
    >
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="lead-pipeline-title" className="text-2xl font-medium" style={displayStyle}>
            Lead pipeline
          </h2>
          <p className="mt-1 text-sm leading-6" style={{ color: C.inkSoft }}>
            {total > 0
              ? `${total.toLocaleString("en-IN")} leads across ${list.length} stages.`
              : "See where every enquiry stands."}
          </p>
        </div>
        <button
          type="button"
          onClick={onViewDetails}
          className={`inline-flex min-h-11 items-center gap-2 self-start rounded-full border px-4 text-sm font-semibold transition-colors duration-200 hover:bg-[#F7F4EE] ${focusRing}`}
          style={{ borderColor: C.line }}
        >
          View details <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Body */}
      <div className="mt-6">
        {list.length === 0 ? (
          <div
            className="flex h-[240px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed px-6 text-center"
            style={{ borderColor: C.line, background: C.paper }}
          >
            <p className="text-base font-semibold">No leads in the pipeline yet</p>
            <p className="max-w-sm text-sm leading-6" style={{ color: C.inkSoft }}>
              Add your first enquiry and it will appear in its stage here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <ul
              className="flex min-w-[460px] items-end gap-3 rounded-2xl p-4 sm:gap-4"
              style={{ background: C.paper }}
              aria-label={summary}
            >
              {list.map((stage, index) => {
                const count = stage.count || 0;
                // Keep non-empty stages visible even when they are tiny next to the largest one.
                const height = count === 0 ? 4 : Math.max(10, (count / maxCount) * BAR_HEIGHT);
                return (
                  <li key={stage.id ?? stage.name ?? index} className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectStage?.(stage)}
                      aria-label={`${stage.name}: ${count} ${count === 1 ? "lead" : "leads"}`}
                      className={`group flex w-full flex-col items-center justify-end gap-2 rounded-xl p-1 ${focusRing}`}
                      style={{ minHeight: BAR_HEIGHT + 76 }}
                    >
                      {/* Count sits above the bar so it never gets clipped by short bars */}
                      <span className="text-2xl font-medium tabular-nums" style={displayStyle}>
                        {count}
                      </span>
                      <span
                        className="w-full rounded-t-xl transition-[filter] duration-200 group-hover:brightness-125"
                        style={{
                          height,
                          background: count === 0 ? C.line : stageColor(index, list.length),
                        }}
                        aria-hidden="true"
                      />
                      <span
                        className="line-clamp-2 min-h-[2.5rem] text-center text-sm font-semibold leading-5"
                        style={{ color: C.ink }}
                      >
                        {stage.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}