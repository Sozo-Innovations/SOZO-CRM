import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle,
  ChevronRight,
  Clock,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Plus,
  Rocket,
  Search,
  TrendingUp,
  Users,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useState, useEffect, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useNavigate } from "react-router";
import { counsellorApi } from "../../lib/api";
import { PaymentRequestModal } from "../components/modals/PaymentRequestModal";
import { AddStudentModal } from "../components/modals/AddStudentModal";
import { SmoothInput } from "@/app/components/ui/smooth-input";

const counsellorStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-counsellor {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    --amber: #F2B544;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-counsellor .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-counsellor :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
  .gx-counsellor details > summary { list-style: none; }
  .gx-counsellor details > summary::-webkit-details-marker { display: none; }
  .gx-counsellor details[open] > summary .gx-chevron { transform: rotate(90deg); }
`;

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
};

const stageDotClass: Record<string, string> = {
  alert: "bg-rose-600",
  red: "bg-rose-400",
  orange: "bg-amber-400",
  green: "bg-emerald-400",
};

const resourceGroups: {
  key: string;
  label: string;
  tone: string;
  chip: string;
  fallback: { title: string; tag: string }[];
}[] = [
  {
    key: "university",
    label: "University guides",
    tone: "text-[var(--teal)]",
    chip: "bg-[var(--teal-tint)] text-[var(--teal)]",
    fallback: [
      { title: "UK universities 2026", tag: "PDF" },
      { title: "Canada intake guide", tag: "PDF" },
      { title: "Australia university list", tag: "XLS" },
      { title: "USA programs guide", tag: "PDF" },
    ],
  },
  {
    key: "visa",
    label: "Visa checklists",
    tone: "text-emerald-700",
    chip: "bg-emerald-50 text-emerald-700",
    fallback: [
      { title: "UK student visa documents", tag: "PDF" },
      { title: "Canada study permit", tag: "PDF" },
      { title: "Schengen checklist", tag: "PDF" },
      { title: "Australia subclass 500", tag: "PDF" },
    ],
  },
  {
    key: "template",
    label: "SOP and templates",
    tone: "text-amber-800",
    chip: "bg-amber-50 text-amber-800",
    fallback: [
      { title: "SOP template v2", tag: "DOCX" },
      { title: "LOR sample format", tag: "DOCX" },
      { title: "Financial statement", tag: "XLS" },
      { title: "Offer letter format", tag: "DOCX" },
    ],
  },
  {
    key: "training",
    label: "Training materials",
    tone: "text-violet-700",
    chip: "bg-violet-50 text-violet-700",
    fallback: [
      { title: "Counsellor handbook", tag: "PDF" },
      { title: "CRM usage guide", tag: "PDF" },
      { title: "IELTS score guide", tag: "PDF" },
      { title: "Scholarship matrix", tag: "XLS" },
    ],
  },
];

/** Formats a date safely; returns a dash for missing or invalid values instead of "Invalid Date". */
function safeDate(value: unknown, options?: Intl.DateTimeFormatOptions) {
  if (!value) return "—";
  const parsed = new Date(value as string);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString(undefined, options ?? { day: "numeric", month: "short", year: "numeric" });
}

function safeTime(value: unknown) {
  if (!value) return "";
  const parsed = new Date(value as string);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function humanize(value?: string | null) {
  return value ? value.replace(/[_-]/g, " ") : "Not set";
}

function Card({ title, subtitle, action, children, className = "" }: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section variants={cardVariants} className={`overflow-hidden rounded-2xl border border-[var(--line)] bg-white ${className}`}>
      <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] px-6 py-5">
        <div className="min-w-0">
          <h2 className="gx-display text-lg font-medium">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-[var(--ink-soft)]">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="px-6 py-10 text-center text-sm text-[var(--ink-soft)]">{children}</p>;
}

export function CounsellorDashboardPage() {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [stats, setStats] = useState<any>(null);
  const [urgentActions, setUrgentActions] = useState<any[]>([]);
  const [pipeline, setPipeline] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [followUps, setFollowUps] = useState<any[]>([]);
  const [webinars, setWebinars] = useState<any[]>([]);
  const [ktDocs, setKtDocs] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [studentSearch, setStudentSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [statsRes, urgentRes, pipelineRes, studentsRes] = await Promise.all([
        counsellorApi.getStats(),
        counsellorApi.getUrgentActions(),
        counsellorApi.getPipeline(),
        counsellorApi.getMyStudents({ limit: 5 }),
      ]);

      const d = statsRes.data || {};
      setStats(d.stats || d);
      setFollowUps(d.todayFollowUps || []);
      setWebinars(d.upcomingWebinars || []);
      setKtDocs(d.ktDocs || []);
      setActivity(d.recentActivity || []);

      const urgentData = urgentRes.data?.urgentActions || urgentRes.data || urgentRes.urgentActions || [];
      setUrgentActions(Array.isArray(urgentData) ? urgentData : []);

      const pipeData = pipelineRes.data?.pipeline || pipelineRes.data || pipelineRes.pipeline || [];
      setPipeline(Array.isArray(pipeData) ? pipeData : []);

      const stData = studentsRes.data?.students || studentsRes.data || studentsRes.students || [];
      setStudents(Array.isArray(stData) ? stData : []);
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
      setLoadError("We couldn't load your dashboard. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = (localStorage.getItem("userName") || "").split(" ")[0];
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });

  const kpiCards: { label: string; value: string | number; icon: LucideIcon }[] = [
    { label: "Assigned leads", value: stats?.assignedLeads ?? "0", icon: Users },
    { label: "Active students", value: stats?.activeStudents ?? "0", icon: GraduationCap },
    { label: "Follow-ups due", value: stats?.followUpsToday ?? "0", icon: Clock },
    { label: "Offers received", value: stats?.offersReceived ?? "0", icon: CheckCircle },
    { label: "Visa approved", value: stats?.visaApproved ?? "0", icon: TrendingUp },
    { label: "Conversion rate", value: stats?.conversionRate ?? "0%", icon: BarChart3 },
  ];

  const term = studentSearch.trim().toLowerCase();
  const visibleStudents = students.filter((s) =>
    [s.name, s.gxId, s.email, s.country]
      .filter(Boolean)
      .some((value: string) => String(value).toLowerCase().includes(term)),
  );

  const manualQuickStart = [
    "Log in with your GX ID and password to see your active students.",
    "Check the urgent action panel for tasks that need attention first.",
    'Click "Quick add" to register a new student.',
    "Use the pipeline overview to move students through application stages.",
    "Use today's follow-ups to keep track of calls and meetings.",
  ];

  return (
    <div className="gx-counsellor space-y-8 pb-12 text-[var(--ink)] antialiased">
      <style>{counsellorStyles}</style>

      {/* Header */}
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm text-[var(--ink-soft)]">{today}</p>
          <h1 className="gx-display mt-1 text-3xl font-medium">
            {greeting}{firstName ? `, ${firstName}` : ""}
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Here is what needs your attention today.</p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold transition hover:border-[var(--ink)]/40"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Request payment
          </button>
          <button
            type="button"
            onClick={() => setShowAddStudent(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,118,110,0.7)] transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Quick add
          </button>
        </div>
      </header>

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </p>
          <button type="button" onClick={fetchDashboardData} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">
            Retry
          </button>
        </div>
      )}

      {showPaymentModal && <PaymentRequestModal onClose={() => setShowPaymentModal(false)} />}
      <AddStudentModal isOpen={showAddStudent} onClose={() => setShowAddStudent(false)} onSuccess={fetchDashboardData} />

      {/* KPIs */}
      <motion.dl
        variants={listVariants}
        initial={reduce ? false : "hidden"}
        animate="show"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6"
      >
        {kpiCards.map((card) => (
          <motion.div
            key={card.label}
            variants={cardVariants}
            className="group rounded-2xl border border-[var(--line)] bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)] transition-transform duration-300 group-hover:scale-105">
              <card.icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <dt className="mt-4 text-sm text-[var(--ink-soft)]">{card.label}</dt>
            <dd className="gx-display mt-1 text-2xl font-medium tabular-nums">{loading ? "–" : card.value}</dd>
          </motion.div>
        ))}
      </motion.dl>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* Left column */}
        <motion.div variants={listVariants} initial={reduce ? false : "hidden"} animate="show" className="space-y-6 lg:col-span-2">
          <Card
            title="Urgent actions"
            subtitle="Students stuck in a stage or waiting on documents"
            action={
              <button type="button" onClick={() => navigate("/alerts")} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--teal)] hover:bg-[var(--teal-tint)]">
                View all
              </button>
            }
          >
            {urgentActions.length > 0 ? (
              <ul className="divide-y divide-[var(--line)]">
                {urgentActions.map((item, i) => (
                  <li key={item.id ?? i} className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-[var(--paper)]/60">
                    <div className="flex min-w-0 items-center gap-4">
                      <span className={`h-10 w-1.5 shrink-0 rounded-full ${stageDotClass[item.status] || "bg-emerald-400"}`} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{item.name}</p>
                        <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                          {humanize(item.stage)} · {item.pendingDays ?? 0} days pending
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/students")}
                      className="min-h-11 shrink-0 rounded-xl bg-[var(--ink)] px-4 text-sm font-semibold text-white transition hover:bg-[#0B1730]"
                    >
                      Update stage
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyNote>No urgent actions pending. Nice work.</EmptyNote>
            )}
          </Card>

          <Card
            title="Pipeline overview"
            subtitle="Where your students are in the admission process"
          >
            {pipeline.length > 0 ? (
              <div className="flex gap-4 overflow-x-auto p-6">
                {pipeline.map((stageData, i) => (
                  <div key={stageData._id ?? i} className="min-w-[210px] flex-1 rounded-xl bg-[var(--paper)] p-4">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-semibold capitalize">{humanize(stageData._id) || "Unknown stage"}</h3>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-[var(--line)]">
                        {stageData.count ?? 0}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {(stageData.students || []).slice(0, 2).map((s: any, j: number) => (
                        <li key={s.gxId ?? j} className="rounded-lg border border-[var(--line)] bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-md hover:shadow-slate-900/5">
                          <p className="truncate text-sm font-semibold">{s.name}</p>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[var(--ink-soft)]">
                            <span className="font-mono">{s.gxId}</span>
                            <span>{s.country || safeDate(s.updatedAt, { day: "numeric", month: "short" })}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => navigate("/students")}
                      className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-[var(--teal)] transition hover:bg-white"
                    >
                      View all
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyNote>No pipeline data yet. Students will appear here as they move through stages.</EmptyNote>
            )}
          </Card>
        </motion.div>

        {/* Right column */}
        <motion.div variants={listVariants} initial={reduce ? false : "hidden"} animate="show" className="space-y-6">
          <Card
            title="Today's follow-ups"
            action={<Calendar className="h-5 w-5 text-[var(--teal)]" aria-hidden="true" />}
          >
            {followUps.length > 0 ? (
              <ul className="divide-y divide-[var(--line)]">
                {followUps.map((task, i) => (
                  <li key={task.id ?? i} className="flex items-start gap-4 px-6 py-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--teal-tint)] text-sm font-semibold text-[var(--teal)]">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-semibold">{task.name}</p>
                        <span className="shrink-0 text-xs tabular-nums text-[var(--ink-soft)]">{safeTime(task.followUpDate)}</span>
                      </div>
                      <p className="mt-0.5 text-xs capitalize text-[var(--ink-soft)]">{humanize(task.status)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyNote>No follow-ups for today.</EmptyNote>
            )}
            <div className="p-4">
              <button
                type="button"
                onClick={() => navigate("/follow-ups")}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--paper)] text-sm font-semibold transition hover:bg-[var(--teal-tint)]"
              >
                View full schedule
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </Card>

          {/* Manual */}
          <Card
            title="Counsellor manual"
            subtitle="Your quick-start guide to SOZO CRM"
            action={<HelpCircle className="h-5 w-5 text-[var(--ink-soft)]" aria-hidden="true" />}
          >
            <div className="divide-y divide-[var(--line)]">
              <details open className="group">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    <Rocket className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                    Quick start
                  </span>
                  <ChevronRight className="gx-chevron h-4 w-4 text-[var(--ink-soft)] transition-transform duration-200" aria-hidden="true" />
                </summary>
                <ol className="space-y-3 px-6 pb-5">
                  {manualQuickStart.map((text, index) => (
                    <li key={text} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--teal)] text-xs font-semibold text-white">
                        {index + 1}
                      </span>
                      <span className="text-sm leading-6 text-[var(--ink-soft)]">{text}</span>
                    </li>
                  ))}
                </ol>
              </details>

              <details className="group">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                    Key features
                  </span>
                  <ChevronRight className="gx-chevron h-4 w-4 text-[var(--ink-soft)] transition-transform duration-200" aria-hidden="true" />
                </summary>
                <div className="space-y-3 px-6 pb-5">
                  {[
                    { icon: AlertCircle, title: "Urgent actions", desc: "Students stuck in stages or waiting on documents. Resolve these first." },
                    { icon: BarChart3, title: "Pipeline overview", desc: "A visual view of where each student is in the admission process." },
                    { icon: Users, title: "My students", desc: "All students assigned to you, with progress and documents." },
                  ].map(({ icon: Icon, title, desc }) => (
                    <div key={title} className="flex gap-3 rounded-xl border border-[var(--line)] p-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--teal-tint)] text-[var(--teal)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{title}</p>
                        <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">{desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </details>

              <details className="group">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-6 py-4 text-sm font-semibold">
                  <span className="flex items-center gap-2">
                    <Lightbulb className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                    Pro tips
                  </span>
                  <ChevronRight className="gx-chevron h-4 w-4 text-[var(--ink-soft)] transition-transform duration-200" aria-hidden="true" />
                </summary>
                <ul className="space-y-3 px-6 pb-5">
                  {[
                    "Update pipeline stages promptly so students see their progress in their portals.",
                    "Review KT docs regularly for the latest university admission requirements.",
                    "Attend scheduled webinars to stay current on visa and immigration changes.",
                  ].map((tip) => (
                    <li key={tip} className="flex items-start gap-3 text-sm leading-6 text-[var(--ink-soft)]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--amber)]" aria-hidden="true" />
                      {tip}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          </Card>
        </motion.div>
      </div>

      {/* My students */}
      <Card
        title="My students"
        subtitle="Students assigned to you"
        action={
          <label className="relative w-full sm:w-72">
            <span className="sr-only">Search my students</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
            <SmoothInput
              type="text"
              value={studentSearch}
              onChange={(e: any) => setStudentSearch(e.target.value)}
              placeholder="Search by name, GX ID, or email"
              className="w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15"
            />
          </label>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead className="bg-[var(--paper)] text-xs font-semibold text-[var(--ink-soft)]">
              <tr>
                <th scope="col" className="px-6 py-3.5">GX ID</th>
                <th scope="col" className="px-6 py-3.5">Student</th>
                <th scope="col" className="px-6 py-3.5">Country</th>
                <th scope="col" className="px-6 py-3.5">Stage</th>
                <th scope="col" className="px-6 py-3.5">Last activity</th>
                <th scope="col" className="px-6 py-3.5"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {visibleStudents.length > 0 ? (
                visibleStudents.map((s, i) => (
                  <tr key={s.gxId ?? i} className="transition-colors hover:bg-[var(--paper)]/60">
                    <td className="px-6 py-4 font-mono text-sm font-semibold text-[var(--teal)]">{s.gxId}</td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-semibold">{s.name}</p>
                      <p className="text-xs text-[var(--ink-soft)]">{s.email}</p>
                    </td>
                    <td className="px-6 py-4 text-sm">{s.country || "—"}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold capitalize text-sky-800">
                        {humanize(s.pipelineStage)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[var(--ink-soft)]">{safeDate(s.updatedAt)}</td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => navigate("/students")}
                        className="min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--teal)] hover:bg-[var(--teal-tint)]"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">
                    {students.length === 0 ? "No students assigned yet." : "No students match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Footer panels */}
      <motion.div variants={listVariants} initial={reduce ? false : "hidden"} animate="show" className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
        <Card
          title="Upcoming webinars"
          action={<Video className="h-5 w-5 text-[var(--teal)]" aria-hidden="true" />}
        >
          <div className="space-y-4 p-6">
            {webinars.length > 0 ? (
              webinars.map((web, i) => (
                <article key={web.id ?? i} className="rounded-xl bg-[var(--paper)] p-4">
                  <h3 className="text-sm font-semibold">{web.title}</h3>
                  <p className="mt-1 text-xs font-medium text-[var(--teal)]">{safeDate(web.scheduledFor, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-xs text-[var(--ink-soft)]">{web.registrations || 0} registrations</span>
                    <button
                      type="button"
                      onClick={() => navigate("/webinars")}
                      className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--teal)]"
                    >
                      Manage <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="py-4 text-center text-sm text-[var(--ink-soft)]">No upcoming webinars.</p>
            )}
            <button
              type="button"
              onClick={() => navigate("/webinars")}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--line)] text-sm font-semibold transition hover:border-[var(--ink)]/40"
            >
              Create new webinar
            </button>
          </div>
        </Card>

        <Card
          title="KT docs and resources"
          action={<FileText className="h-5 w-5 text-[var(--teal)]" aria-hidden="true" />}
        >
          <div className="space-y-6 p-6">
            {resourceGroups.map((group) => {
              const fromApi = ktDocs.filter((d: any) => d.category === group.key);
              const items = fromApi.length > 0 ? fromApi : group.fallback;
              return (
                <div key={group.key}>
                  <p className={`mb-3 text-xs font-semibold ${group.tone}`}>{group.label}</p>
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {items.map((res: any, i: number) => (
                      <li key={res.id ?? i}>
                        <button
                          type="button"
                          onClick={() => navigate("/documents")}
                          className="group flex w-full items-center gap-3 rounded-xl border border-[var(--line)] p-3 text-left transition hover:border-[var(--teal)]/40 hover:bg-[var(--paper)]"
                        >
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">{res.title}</span>
                          <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${group.chip}`}>{res.tag || "DOC"}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-soft)] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => navigate("/documents")}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] text-sm font-semibold transition hover:border-[var(--ink)]/40"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              View all documents
            </button>
          </div>
        </Card>

        <Card
          title="Recent activity"
          action={<Bell className="h-5 w-5 text-[var(--teal)]" aria-hidden="true" />}
          className="md:col-span-2 xl:col-span-1"
        >
          {activity.length > 0 ? (
            <ol className="relative space-y-5 p-6 before:absolute before:bottom-8 before:left-[33px] before:top-8 before:w-px before:bg-[var(--line)]">
              {activity.map((act, i) => (
                <li key={act.id ?? i} className="relative flex gap-4">
                  <span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-[var(--teal)] bg-white" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold capitalize">{humanize(act.action)}</p>
                    <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                      {act.module || "System"} · {safeTime(act.timestamp)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyNote>No recent activity.</EmptyNote>
          )}
        </Card>
      </motion.div>
    </div>
  );
}