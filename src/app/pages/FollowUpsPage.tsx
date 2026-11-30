import { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Calendar, Plus, Search, Clock, AlertCircle, CheckCircle2 } from "lucide-react";
import { AddFollowUpModal } from "../components/modals/AddFollowUpModal";
import { amApi, leadApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

const followUpStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-followups {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-followups .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-followups :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const fieldClass =
  "w-full rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15";

const priorityTone: Record<string, string> = {
  high: "bg-rose-50 text-rose-700",
  medium: "bg-amber-50 text-amber-800",
  low: "bg-slate-100 text-slate-700",
};

const pad = (value: number) => String(value).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. Using UTC here shifted "today" for users east of UTC (such as India). */
function localDateKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDue(dateKey: string, time?: string) {
  const parsed = new Date(`${dateKey}T00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  const day = parsed.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return time && time !== "00:00" ? `${day} at ${time}` : day;
}

export function FollowUpsPage() {
  const reduce = useReducedMotion();
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPriority, setFilterPriority] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const userRole = (localStorage.getItem("userRole") || "").toUpperCase();
  const isTelecaller = userRole === "TELECALLER";

  useEffect(() => {
    fetchFollowUps();
  }, []);

  const fetchFollowUps = async () => {
    setLoading(true);
    setLoadError("");
    try {
      if (isTelecaller) {
        const res: any = await leadApi.getLeadQueue();
        const data = res.data || res;

        let leads: any[] = [];
        if (Array.isArray(data)) {
          leads = data;
        } else {
          leads = [
            ...(data.missedFollowups || []),
            ...(data.newLeads || []),
            ...(data.oldLeads || []),
          ];
        }

        const uniqueLeadsMap = new Map();
        leads.forEach((l) => {
          if (l && l._id) uniqueLeadsMap.set(l._id, l);
        });
        const uniqueLeads = Array.from(uniqueLeadsMap.values());

        const mappedFollowUps = uniqueLeads
          .filter((lead) => lead.followUpDate || lead.status === "Follow-up scheduled" || lead.status === "Call not answered")
          .map((lead) => {
            let isOverdue = false;
            let dueDateStr = localDateKey(new Date());
            let dueTimeStr = "00:00";

            if (lead.followUpDate) {
              const d = new Date(lead.followUpDate);
              dueDateStr = localDateKey(d);
              dueTimeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
              isOverdue = d.getTime() < new Date().getTime();
            } else if (lead.status === "Call not answered") {
              isOverdue = true;
            }

            return {
              _id: lead._id,
              id: lead._id,
              studentName: lead.name || "Unknown lead",
              priority: isOverdue ? "High" : "Medium",
              dueDate: dueDateStr,
              dueTime: dueTimeStr,
              type: lead.status || "Call log",
              agent: lead.assignedTo || "Telecaller",
              notes: lead.notes || `Phone: ${lead.phone || "N/A"}`,
              status: isOverdue ? "overdue" : "scheduled",
            };
          });

        setFollowUps(mappedFollowUps);
      } else {
        // Only AGENT_MANAGER and above should call this endpoint
        const res = await amApi.followUps.list();
        setFollowUps(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch follow-ups", err);
      setLoadError("We couldn't load your follow-ups. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const term = searchTerm.trim().toLowerCase();
  const filteredFollowUps = followUps.filter((followUp) => {
    const studentName = followUp.studentName || followUp.target || "";
    const type = followUp.type || "";
    const priority = followUp.priority || "Medium";

    const matchesSearch = studentName.toLowerCase().includes(term) || type.toLowerCase().includes(term);
    const matchesPriority = filterPriority === "all" || priority.toLowerCase() === filterPriority;
    return matchesSearch && matchesPriority;
  });

  const todayKey = localDateKey(new Date());
  const overdueCount = followUps.filter((f) => f.status?.toLowerCase() === "overdue").length;
  const todayCount = followUps.filter((f) => f.dueDate === todayKey).length;
  const upcomingCount = followUps.filter(
    (f) => f.status?.toLowerCase() === "scheduled" || f.status?.toLowerCase() === "pending",
  ).length;

  const handleComplete = async (id: string) => {
    try {
      if (isTelecaller) {
        await leadApi.updateLeadStatus(id, { status: "Contacted" });
      } else {
        await amApi.followUps.update(id, { status: "completed" });
      }
      fetchFollowUps();
    } catch (err) {
      console.error("Failed to complete follow-up", err);
    }
  };

  const stats = [
    { label: "Total follow-ups", value: followUps.length, tone: "text-[var(--ink)]" },
    { label: "Overdue", value: overdueCount, tone: overdueCount > 0 ? "text-rose-700" : "text-[var(--ink)]" },
    { label: "Due today", value: todayCount, tone: "text-amber-700" },
    { label: "Upcoming", value: upcomingCount, tone: "text-[var(--teal)]" },
  ];

  return (
    <div className="gx-followups p-4 text-[var(--ink)] antialiased sm:p-6">
      <style>{followUpStyles}</style>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gx-display text-3xl font-medium">Follow-ups</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Keep track of every call you promised to make.</p>
        </div>
        {!isTelecaller && (
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0B1730]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add follow-up
          </button>
        )}
      </header>

      {/* Stats */}
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-[var(--line)] bg-white p-5">
            <dt className="text-sm text-[var(--ink-soft)]">{stat.label}</dt>
            <dd className={`gx-display mt-2 text-3xl font-medium tabular-nums ${stat.tone}`}>{loading ? "–" : stat.value}</dd>
          </div>
        ))}
      </dl>

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--line)] bg-white p-4">
        <label className="relative min-w-[200px] flex-1">
          <span className="sr-only">Search follow-ups</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
          <SmoothInput
            type="text"
            placeholder="Search by student name or type"
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            className={`${fieldClass} pl-10`}
          />
        </label>
        <label>
          <span className="sr-only">Filter by priority</span>
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} className={`${fieldClass} sm:w-44`}>
            <option value="all">All priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </label>
      </div>

      {loadError && (
        <div role="alert" className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </p>
          <button type="button" onClick={fetchFollowUps} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">
            Retry
          </button>
        </div>
      )}

      {/* List */}
      <div className="relative min-h-[320px]">
        {loading ? (
          <div role="status" aria-live="polite" className="space-y-4">
            <span className="sr-only">Loading your follow-ups…</span>
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-32 animate-pulse rounded-2xl bg-[var(--paper)]" />
            ))}
          </div>
        ) : (
          <motion.ul layout className="space-y-4">
            <AnimatePresence initial={false}>
              {filteredFollowUps.map((followUp) => {
                const id = followUp.id || followUp._id;
                const isOverdue = followUp.status?.toLowerCase() === "overdue";
                const priority = (followUp.priority || "Medium").toLowerCase();
                const title = followUp.studentName || followUp.target || "Untitled follow-up";
                return (
                  <motion.li
                    key={id}
                    layout={!reduce}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, x: 24, height: 0, marginBottom: 0 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="overflow-hidden"
                  >
                    <article
                      className={`relative flex flex-col gap-5 overflow-hidden rounded-2xl border bg-white p-6 transition duration-300 hover:shadow-lg hover:shadow-slate-900/5 sm:flex-row sm:items-start sm:justify-between ${
                        isOverdue ? "border-rose-200" : "border-[var(--line)]"
                      }`}
                    >
                      {isOverdue && <span className="absolute inset-y-0 left-0 w-1 bg-rose-500" aria-hidden="true" />}

                      <div className="flex min-w-0 flex-1 items-start gap-4">
                        <span
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                            isOverdue ? "bg-rose-50 text-rose-600" : "bg-[var(--teal-tint)] text-[var(--teal)]"
                          }`}
                        >
                          {isOverdue ? <AlertCircle className="h-5 w-5" aria-hidden="true" /> : <Clock className="h-5 w-5" aria-hidden="true" />}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="font-semibold">{title}</h3>
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${priorityTone[priority] || priorityTone.low}`}>
                              {followUp.priority || "Medium"} priority
                            </span>
                            {isOverdue && <span className="text-xs font-semibold text-rose-700">Overdue</span>}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[var(--ink-soft)]">
                            <span className="flex items-center gap-1.5">
                              <Calendar className="h-4 w-4" aria-hidden="true" />
                              {formatDue(followUp.dueDate, followUp.dueTime)}
                            </span>
                            <span>{followUp.type || "General follow-up"}</span>
                            <span>Agent: {followUp.agent || "Assigned"}</span>
                          </div>

                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--ink-soft)]">
                            {followUp.notes || "No additional notes provided."}
                          </p>
                        </div>
                      </div>

                      {!isTelecaller && (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            disabled
                            title="Rescheduling is coming soon"
                            className="inline-flex min-h-11 items-center rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink-soft)]/60"
                          >
                            Reschedule
                          </button>
                          <button
                            type="button"
                            onClick={() => handleComplete(id)}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            Complete
                          </button>
                        </div>
                      )}
                    </article>
                  </motion.li>
                );
              })}
            </AnimatePresence>

            {filteredFollowUps.length === 0 && (
              <motion.li
                layout={false}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="list-none rounded-2xl border border-dashed border-[var(--line)] bg-white px-6 py-16 text-center"
              >
                <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--teal-tint)] text-[var(--teal)]">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <h3 className="gx-display text-2xl font-medium">
                  {followUps.length === 0 ? "All follow-ups completed" : "No follow-ups match"}
                </h3>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  {followUps.length === 0
                    ? "You have no pending tasks right now."
                    : "Try a different search or priority filter."}
                </p>
              </motion.li>
            )}
          </motion.ul>
        )}
      </div>

      <AddFollowUpModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
    </div>
  );
}