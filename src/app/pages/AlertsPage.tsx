import { useEffect, useState } from "react";
import { AlertTriangle, BellRing, CheckCircle2, ClipboardList, Clock, PhoneCall, RefreshCw, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "../../lib/api";

const filters = ["All", "High", "Medium", "Low"] as const;
type Filter = (typeof filters)[number];

function priorityMeta(priority?: string) {
  if (priority === "High") return { tile: "bg-rose-50 text-rose-600", badge: "bg-rose-50 text-rose-700" };
  if (priority === "Medium") return { tile: "bg-amber-50 text-amber-700", badge: "bg-amber-50 text-amber-800" };
  return { tile: "bg-[var(--teal-tint)] text-[var(--teal)]", badge: "bg-[var(--paper)] text-[var(--ink-soft)]" };
}

function typeIcon(type?: string) {
  if (type === "Follow-up") return Clock;
  if (type === "Call") return PhoneCall;
  if (type === "Deadline") return AlertTriangle;
  if (type === "Task") return ClipboardList;
  if (type === "System") return Settings2;
  return BellRing;
}

export function AlertsPage() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>("All");

  useEffect(() => {
    fetchAlerts();
  }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const res: any = await adminApi.system.getAlerts();
      const alertsData = res.alerts || res.data?.alerts || (Array.isArray(res.data) ? res.data : []) || [];
      setAlerts(alertsData);
    } catch (err: any) {
      console.error("Failed to fetch alerts:", err);
      toast.error(err?.message || "We couldn't load alerts. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const visible = filter === "All" ? alerts : alerts.filter((a) => a.priority === filter);

  // The old "New Reminders" card counted every alert, so it is labelled "Total alerts" here.
  const statCards = [
    { label: "Critical alerts", value: alerts.filter((a) => a.priority === "High").length, icon: AlertTriangle },
    { label: "Pending tasks", value: alerts.filter((a) => a.type === "Task").length, icon: ClipboardList },
    { label: "System alerts", value: alerts.filter((a) => a.type === "System").length, icon: Settings2 },
    { label: "Total alerts", value: alerts.length, icon: BellRing },
  ];

  return (
    <div className="gx-app min-h-full bg-[var(--paper)] p-4 text-[var(--ink)] antialiased sm:p-6 lg:p-8">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
      `}</style>

      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Alerts and reminders</h1>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Keep up with critical alerts and pending tasks.</p>
          </div>
          <button
            type="button"
            onClick={fetchAlerts}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--ink)]/20 bg-white px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Stats */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <Icon className="h-5 w-5" />
              </span>
              <p className="gx-display mt-4 text-3xl font-medium">{value}</p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{label}</p>
            </div>
          ))}
        </div>

        {/* Feed */}
        <div className="mt-6 overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <h2 className="gx-display text-2xl font-medium">Live alert feed</h2>
            <div role="group" aria-label="Filter by priority" className="inline-flex self-start rounded-full border border-[var(--line)] bg-[var(--paper)] p-1">
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`min-h-9 rounded-full px-4 text-sm font-semibold transition ${filter === f ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <ul className="divide-y divide-[var(--line)]" aria-busy={loading}>
            {loading &&
              Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="flex gap-4 p-5 sm:p-6">
                  <div className="h-11 w-11 animate-pulse rounded-full bg-[var(--paper)]" />
                  <div className="flex-1 space-y-3">
                    <div className="h-4 w-1/3 animate-pulse rounded-full bg-[var(--paper)]" />
                    <div className="h-3 w-3/4 animate-pulse rounded-full bg-[var(--paper)]" />
                  </div>
                </li>
              ))}

            {!loading &&
              visible.map((alert, i) => {
                const { tile, badge } = priorityMeta(alert.priority);
                const Icon = typeIcon(alert.type);
                return (
                  <li key={alert._id || alert.id || i} className="flex gap-4 p-5 transition-colors hover:bg-[var(--paper)]/60 sm:p-6">
                    <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${tile}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-[15px] font-semibold">{alert.title}</h3>
                        {alert.priority && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badge}`}>{alert.priority} priority</span>}
                      </div>
                      {alert.desc && <p className="mt-1.5 text-sm leading-6 text-[var(--ink-soft)]">{alert.desc}</p>}
                      {alert.time && <p className="mt-2 text-xs font-medium text-[var(--ink-soft)]">{alert.time}</p>}
                    </div>
                  </li>
                );
              })}
          </ul>

          {!loading && visible.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <CheckCircle2 className="h-6 w-6" />
              </span>
              <h3 className="gx-display mt-5 text-2xl font-medium">{filter === "All" ? "You're all caught up" : `No ${filter.toLowerCase()}-priority alerts`}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">{filter === "All" ? "New alerts and reminders will appear here as they come in." : "Switch the filter to see alerts at other priorities."}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}