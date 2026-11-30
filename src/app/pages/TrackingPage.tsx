import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  Clock,
  Coffee,
  Download,
  Filter,
  Laptop,
  Loader2,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from "lucide-react";
import { adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type RawRow = Record<string, any>;
type AttendanceRow = {
  id: string;
  name: string;
  role: string;
  login: string;
  logout: string | null; // null = still active
  active: string;
  idle: string;
  status: "Present" | "Inactive";
  performance: "High" | "Neutral" | "Low";
};
type Notice = { type: "success" | "error"; text: string } | null;

// Local calendar date (toISOString() returns the UTC date, which is "yesterday" in India before 5:30 AM).
const toISODate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const formatTime = (value?: string) =>
  value ? new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—";

const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${Math.floor(minutes % 60)}m`;

const titleCase = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : "—");

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";

const mapAttendanceData = (rawData: RawRow[]): AttendanceRow[] =>
  rawData
    .filter((row) => row.userId?.role !== "ADMIN") // Hide admin's data
    .map((row, index) => {
      const activeTime = row.activeTime ?? row.activeTimeMinutes ?? 0;
      const idleTime = row.idleTime ?? row.idleTimeMinutes ?? 0;
      return {
        id: String(row._id ?? row.id ?? `${row.gxId ?? "row"}-${index}`),
        name: row.userId?.name || row.gxId || "Unknown",
        role: titleCase(row.userId?.role || ""),
        login: formatTime(row.loginTime),
        logout: row.logoutTime ? formatTime(row.logoutTime) : null,
        active: formatDuration(activeTime),
        idle: formatDuration(idleTime),
        status: row.status === "active" || row.status === "present" ? "Present" : "Inactive",
        performance: activeTime > 300 ? "High" : activeTime > 120 ? "Neutral" : "Low",
      };
    });

const PERFORMANCE_STYLE: Record<AttendanceRow["performance"], string> = {
  High: "bg-[var(--teal-tint)] text-[var(--teal)]",
  Neutral: "bg-[#FDF3DC] text-[#8A5A00]",
  Low: "bg-rose-50 text-rose-700",
};

export function TrackingPage() {
  const today = toISODate(new Date());
  const [date, setDate] = useState(today);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [attendance, setAttendance] = useState<AttendanceRow[]>([]);
  const [rangeLabel, setRangeLabel] = useState("");
  const [stats, setStats] = useState({ activeNow: "0 / 0", avgHours: "0h", onLeave: "0 Today", attendance: "0%" });

  const [pastStartDate, setPastStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return toISODate(d);
  });
  const [pastEndDate, setPastEndDate] = useState(today);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  useEffect(() => {
    let cancelled = false; // ignore stale responses when the date changes quickly
    (async () => {
      setLoading(true);
      setLoadError("");
      setRangeLabel("");
      try {
        const res: any = await adminApi.attendance.list({ date });
        if (cancelled) return;
        const rawData = Array.isArray(res.data) ? res.data : res.data?.attendance || res.data || [];
        setAttendance(mapAttendanceData(rawData));
        if (res.summary) {
          const sum = res.summary;
          setStats({
            activeNow: `${sum.activeNowMembers || 0} / ${sum.totalEmployees || 0}`,
            avgHours: `${(sum.avgWorkingHoursAll || 0).toFixed(1)}h`,
            onLeave: `${sum.onLeaveMembers || 0} Today`,
            attendance: `${Math.round(sum.attendancePercentAll || 0)}%`,
          });
        }
      } catch (err) {
        console.error("Failed to fetch attendance:", err);
        if (!cancelled) setLoadError("We couldn't load attendance for this date. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [date, reloadKey]);

  const rangeInvalid = !!pastStartDate && !!pastEndDate && pastStartDate > pastEndDate;

  const viewToday = () => {
    setDate(today);
    setReloadKey((k) => k + 1);
  };

  const handleCalculatePastData = async () => {
    if (!pastStartDate || !pastEndDate || rangeInvalid) return;
    setIsCalculating(true);
    setNotice(null);
    try {
      const res: any = await adminApi.attendance.calculate({ startDate: pastStartDate, endDate: pastEndDate });
      setAttendance(mapAttendanceData(res.data?.records || []));
      setRangeLabel(`${pastStartDate} to ${pastEndDate}`);
      setNotice({ type: "success", text: "Past data calculated. The table now shows that date range." });
    } catch (err) {
      console.error("Failed to calculate past data:", err);
      setNotice({ type: "error", text: "We couldn't calculate past data. Your dates are still saved, so you can try again." });
    } finally {
      setIsCalculating(false);
    }
  };

  const handleExportPastData = async () => {
    if (!pastStartDate || !pastEndDate || rangeInvalid) return;
    setIsExporting(true);
    setNotice(null);
    try {
      const blob = await adminApi.attendance.export(pastStartDate, pastEndDate);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `attendance_export_${pastStartDate}_to_${pastEndDate}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Failed to export past data:", err);
      setNotice({ type: "error", text: "We couldn't export this range. Please try again." });
    } finally {
      setIsExporting(false);
    }
  };

  const roles = useMemo(() => Array.from(new Set(attendance.map((r) => r.role).filter((r) => r !== "—"))).sort(), [attendance]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attendance.filter(
      (r) => (roleFilter === "all" || r.role === roleFilter) && (!q || r.name.toLowerCase().includes(q)),
    );
  }, [attendance, query, roleFilter]);

  const kpis = [
    { label: "Active now", value: stats.activeNow, icon: Laptop },
    { label: "Avg working hours", value: stats.avgHours, icon: Clock },
    { label: "On leave", value: stats.onLeave, icon: Coffee },
    { label: "Attendance", value: stats.attendance, icon: UserCheck },
  ];

  const viewingLabel = rangeLabel
    ? `Showing calculated records for ${rangeLabel}`
    : `Showing ${new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`;

  const dateInputClass =
    "mt-2 block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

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
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Team</p>
          <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">Employee tracking</h1>
          <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
            Monitor daily attendance, active hours, and how your team is working.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="tracking-date" className="text-xs font-semibold text-[var(--ink-soft)]">Date</label>
            <SmoothInput
              id="tracking-date"
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className={dateInputClass}
            />
          </div>
          <button
            type="button"
            onClick={viewToday}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[#263653]"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" /> View today
          </button>
        </div>
      </header>

      {/* Past records */}
      <section aria-labelledby="past-title" className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8">
        <h2 id="past-title" className="gx-display text-2xl font-medium">Past records</h2>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">Pick a date range to calculate attendance or export it as a CSV.</p>
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-4 sm:grid-cols-2 lg:w-[460px]">
            <div>
              <label htmlFor="past-start" className="text-xs font-semibold text-[var(--ink-soft)]">Start date</label>
              <SmoothInput id="past-start" type="date" value={pastStartDate} max={pastEndDate || today} onChange={(e) => setPastStartDate(e.target.value)} className={dateInputClass} />
            </div>
            <div>
              <label htmlFor="past-end" className="text-xs font-semibold text-[var(--ink-soft)]">End date</label>
              <SmoothInput id="past-end" type="date" value={pastEndDate} min={pastStartDate} max={today} onChange={(e) => setPastEndDate(e.target.value)} className={dateInputClass} />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleCalculatePastData}
              disabled={isCalculating || rangeInvalid || !pastStartDate || !pastEndDate}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ink)]/20 bg-white px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCalculating ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Clock className="h-4 w-4" aria-hidden="true" />}
              {isCalculating ? "Calculating…" : "Calculate past data"}
            </button>
            <button
              type="button"
              onClick={handleExportPastData}
              disabled={isExporting || rangeInvalid || !pastStartDate || !pastEndDate}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              {isExporting ? "Exporting…" : "Export data"}
            </button>
          </div>
        </div>
        {rangeInvalid && (
          <p role="alert" className="mt-4 text-sm font-semibold text-rose-700">The start date must be on or before the end date.</p>
        )}
        {notice && (
          <p
            role={notice.type === "error" ? "alert" : "status"}
            className={`mt-4 rounded-xl border px-4 py-3 text-sm ${notice.type === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-[var(--teal)]/20 bg-[var(--teal-tint)] text-[var(--ink)]"}`}
          >
            {notice.text}
          </p>
        )}
      </section>

      {/* KPIs */}
      <section aria-label="Today at a glance" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon }) => (
          <article key={label} className="flex items-center gap-4 rounded-3xl border border-[var(--line)] bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--ink-soft)]">{label}</p>
              {loading ? (
                <div className="mt-1.5 h-7 w-20 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
              ) : (
                <p className="gx-display text-2xl font-medium tabular-nums">{value}</p>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Table */}
      <section aria-labelledby="table-title" className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
        <div className="flex flex-col gap-4 border-b border-[var(--line)] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="table-title" className="gx-display text-2xl font-medium">Attendance</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]" aria-live="polite">
              {viewingLabel}
              {!loading && !loadError && ` · ${filtered.length} of ${attendance.length} employees`}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <SmoothInput
                type="search"
                aria-label="Search employees by name"
                placeholder="Search employee"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-4 text-sm text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <select
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-8 text-sm font-semibold outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              >
                <option value="all">All roles</option>
                {roles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600"><AlertCircle className="h-6 w-6" aria-hidden="true" /></span>
            <div>
              <p className="gx-display text-xl font-medium">Attendance didn’t load</p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
            </div>
            <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]">
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : (
          <div className="min-h-[240px] overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <caption className="sr-only">Employee attendance, login times, active and idle hours, status and performance</caption>
              <thead className="bg-[var(--paper)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">
                <tr>
                  <th scope="col" className="px-6 py-4">Employee</th>
                  <th scope="col" className="px-6 py-4">Log in / out</th>
                  <th scope="col" className="px-6 py-4">Active / idle</th>
                  <th scope="col" className="px-6 py-4">Status</th>
                  <th scope="col" className="px-6 py-4 text-right">Performance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {loading &&
                  [0, 1, 2, 3, 4].map((i) => (
                    <tr key={`sk-${i}`}>
                      <td className="px-6 py-5" colSpan={5}>
                        <div className="h-8 rounded-lg bg-[var(--paper)] motion-safe:animate-pulse" />
                      </td>
                    </tr>
                  ))}

                {!loading &&
                  filtered.map((row) => (
                    <tr key={row.id} className="transition-colors hover:bg-[var(--paper)]/60">
                      <th scope="row" className="px-6 py-4 font-normal">
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold text-[var(--teal)]" aria-hidden="true">{initials(row.name)}</span>
                          <div>
                            <p className="font-semibold">{row.name}</p>
                            <p className="text-xs text-[var(--ink-soft)]">{row.role}</p>
                          </div>
                        </div>
                      </th>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5 text-sm tabular-nums text-[var(--ink-soft)]">
                          <span className="inline-flex items-center gap-2"><LogIn className="h-3.5 w-3.5 text-[var(--teal)]" aria-hidden="true" /><span className="sr-only">Logged in at</span>{row.login}</span>
                          <span className="inline-flex items-center gap-2">
                            <LogOut className="h-3.5 w-3.5 text-[var(--ink-soft)]" aria-hidden="true" />
                            <span className="sr-only">Logged out at</span>
                            {row.logout ?? <span className="font-semibold text-[var(--teal)]">Still active</span>}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold tabular-nums">{row.active}</p>
                        <p className="text-xs tabular-nums text-[var(--ink-soft)]">{row.idle} idle</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${row.status === "Present" ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${row.status === "Present" ? "bg-[var(--teal)]" : "bg-[var(--ink-soft)]"}`} aria-hidden="true" />
                          {row.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${PERFORMANCE_STYLE[row.performance]}`}>{row.performance}</span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>

            {!loading && filtered.length === 0 && (
              <div className="flex flex-col items-center px-6 py-14 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--paper)] text-[var(--teal)]"><Users className="h-6 w-6" aria-hidden="true" /></span>
                <p className="gx-display mt-4 text-lg font-medium">{attendance.length === 0 ? "No attendance records" : "No one matches your search"}</p>
                <p className="mt-1 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
                  {attendance.length === 0
                    ? "Nothing was recorded for this date. Try another day, or calculate a past range."
                    : "Try a different name, or set the role filter back to “All roles”."}
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}