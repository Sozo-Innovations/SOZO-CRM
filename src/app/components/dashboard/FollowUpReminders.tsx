import { useMemo, type CSSProperties } from "react";
import { AlertCircle, ArrowRight, BellRing, CalendarCheck2, Clock } from "lucide-react";

type FollowUp = {
  id?: string | number;
  name: string;
  type?: string;
  time?: string;
  overdue?: boolean;
};

type Props = {
  followUps?: FollowUp[];
  onSelect?: (followUp: FollowUp) => void;
  onViewAll?: () => void;
};

/* Same tokens as the landing page and AgentPerformanceChart. */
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

export function FollowUpReminders({ followUps = [], onSelect, onViewAll }: Props) {
  // Overdue first, then the original order (sort is stable).
  const items = useMemo(() => {
    const list = Array.isArray(followUps) ? followUps : [];
    return [...list].sort((a, b) => Number(!!b.overdue) - Number(!!a.overdue));
  }, [followUps]);

  const overdueCount = items.filter((item) => item.overdue).length;

  return (
    <section
      className="overflow-hidden rounded-[28px] border bg-white shadow-[0_30px_80px_-45px_rgba(20,33,61,0.35)]"
      style={{ ...rootStyle, borderColor: C.line, color: C.ink }}
      aria-labelledby="follow-ups-title"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b p-5 sm:p-6" style={{ borderColor: C.line }}>
        <div>
          <h2 id="follow-ups-title" className="text-2xl font-medium" style={displayStyle}>
            Follow-ups
          </h2>
          <p className="mt-1 text-sm leading-6" style={{ color: C.inkSoft }}>
            {items.length === 0
              ? "Nothing scheduled right now."
              : overdueCount > 0
                ? `${overdueCount} overdue, ${items.length - overdueCount} coming up.`
                : `${items.length} coming up. You're on track.`}
          </p>
        </div>
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
          style={{ background: C.tealTint, color: C.teal }}
          aria-hidden="true"
        >
          <BellRing className="h-5 w-5" />
        </span>
      </div>

      {/* List */}
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: C.tealTint, color: C.teal }}>
            <CalendarCheck2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-base font-semibold">You're all caught up</p>
          <p className="max-w-xs text-sm leading-6" style={{ color: C.inkSoft }}>
            Set a follow-up on any lead or student and it will appear here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2 p-3 sm:p-4">
          {items.map((followUp, index) => {
            const overdue = !!followUp.overdue;
            const Icon = overdue ? AlertCircle : Clock;
            return (
              <li key={followUp.id ?? index}>
                <button
                  type="button"
                  onClick={() => onSelect?.(followUp)}
                  className={`flex min-h-14 w-full items-start gap-3.5 rounded-2xl border p-3.5 text-left transition-colors duration-200 hover:bg-[#F7F4EE] ${focusRing}`}
                  style={
                    overdue
                      ? { background: C.alertTint, borderColor: C.alertLine }
                      : { background: "#fff", borderColor: C.line }
                  }
                >
                  <span
                    className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                    style={
                      overdue
                        ? { background: "#fff", color: C.alert }
                        : { background: C.tealTint, color: C.teal }
                    }
                    aria-hidden="true"
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">{followUp.name}</span>
                    {followUp.type && (
                      <span className="mt-0.5 block truncate text-sm" style={{ color: C.inkSoft }}>
                        {followUp.type}
                      </span>
                    )}
                    <span
                      className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold"
                      style={{ color: overdue ? C.alert : C.teal }}
                    >
                      {/* Text label so overdue never relies on color alone */}
                      {overdue && (
                        <span
                          className="rounded-full px-2 py-0.5 text-xs font-bold"
                          style={{ background: C.alert, color: "#fff" }}
                        >
                          Overdue
                        </span>
                      )}
                      {followUp.time}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Footer */}
      <div className="border-t p-3 sm:p-4" style={{ borderColor: C.line }}>
        <button
          type="button"
          onClick={onViewAll}
          className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold transition-colors duration-200 hover:border-[#14213D] ${focusRing}`}
          style={{ borderColor: `${C.ink}33` }}
        >
          View all follow-ups <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}