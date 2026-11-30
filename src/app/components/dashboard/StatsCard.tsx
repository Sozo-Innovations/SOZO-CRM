import type { CSSProperties } from "react";
import { Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  change: string;
  changeType: "positive" | "negative" | "neutral";
  icon: LucideIcon;
  /** Kept so existing callers still compile. The card now uses the shared teal icon style. */
  iconBgColor?: string;
  /** Kept so existing callers still compile. The card now uses the shared teal icon style. */
  iconColor?: string;
}

/* Same tokens as the landing page and the other dashboard components. */
const C = {
  ink: "#14213D",
  inkSoft: "#4B5566",
  paper: "#F7F4EE",
  line: "#E4DED3",
  teal: "#0F766E",
  tealTint: "#E3F1EE",
  alert: "#BE123C",
  alertTint: "#FFF1F3",
};

const rootStyle = {
  fontFamily: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as CSSProperties;
const displayStyle = {
  fontFamily: "'Fraunces', Georgia, serif",
  letterSpacing: "-0.02em",
} as CSSProperties;

/* Each change type gets its own icon and a hidden text prefix, so color is never the only signal. */
const CHANGE = {
  positive: { Icon: TrendingUp, label: "Up", style: { background: C.tealTint, color: C.teal } },
  negative: { Icon: TrendingDown, label: "Down", style: { background: C.alertTint, color: C.alert } },
  neutral: { Icon: Minus, label: "No change", style: { background: C.paper, color: C.inkSoft } },
} as const;

export function StatsCard({ title, value, change, changeType, icon: Icon }: StatsCardProps) {
  const { Icon: ChangeIcon, label, style } = CHANGE[changeType] ?? CHANGE.neutral;

  return (
    <article
      className="rounded-[24px] border bg-white p-5 shadow-[0_24px_60px_-40px_rgba(20,33,61,0.35)] sm:p-6"
      style={{ ...rootStyle, borderColor: C.line, color: C.ink }}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl sm:h-12 sm:w-12"
          style={{ background: C.tealTint, color: C.teal }}
          aria-hidden="true"
        >
          <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
        </span>

        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:text-sm"
          style={style}
        >
          <ChangeIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          <span className="sr-only">{label}: </span>
          {change}
        </span>
      </div>

      <p className="mt-5 text-3xl font-medium tabular-nums sm:text-4xl" style={displayStyle}>
        {value}
      </p>
      <p className="mt-1 line-clamp-1 text-sm font-medium" style={{ color: C.inkSoft }}>
        {title}
      </p>
    </article>
  );
}