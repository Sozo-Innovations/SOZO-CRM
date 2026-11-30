import {
  Search,
  Plus,
  MoreVertical,
  RotateCcw,
  CreditCard,
  HelpCircle,
  Users,
  UserPlus,
  GraduationCap,
  FileText,
  FileCheck,
  CheckCircle2,
  XCircle,
  DollarSign,
  Calendar,
  Users2,
  BarChart3,
  TrendingUp,
  Loader2,
  Gift,
  Info,
  Filter,
  Clock,
  CheckCircle,
  Hourglass,
  PhoneMissed,
  XOctagon,
  Sparkles,
  Lightbulb,
  Rocket,
  ClipboardList,
  type LucideIcon,
} from "lucide-react";
import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { useNavigate, useParams } from "react-router";
import { adminApi, telecallerApi } from "../../lib/api";
import { AgentManagerDashboardPage } from "./AgentManagerDashboardPage";
import { AgentDashboardPage } from "./AgentDashboardPage";
import { CounsellorDashboardPage } from "./CounsellorDashboardPage";
import { VisaAgentDashboardPage } from "./visa-agent/VisaAgentDashboardPage";
import { PaymentRequestModal } from "../components/modals/PaymentRequestModal";
import { AddLeadModal } from "../components/modals/AddLeadModal";

const gxStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-root {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    --amber: #F2B544;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-root :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 3px;
    border-radius: 8px;
  }
`;

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
};

type Tone = "teal" | "rose";

export function DashboardPage() {
  const navigate = useNavigate();
  const { slug: routeWorkspaceSlug } = useParams();
  const reduce = useReducedMotion();
  const role = localStorage.getItem("userRole") || "ADMIN";
  const isAdmin = role === "ADMIN";
  const isAM = role === "AGENT_MANAGER";
  const isAgent = role === "AGENT";
  const isCounsellor = role === "COUNSELLOR";
  const isTelecaller = role === "TELECALLER";
  const isVisaAgent = role === "VISA_AGENT";

  const [activeUpdateTab, setActiveUpdateTab] = useState("All");
  const [loading, setLoading] = useState(isAdmin);
  const [summary, setSummary] = useState<any>(null);
  const [charts, setCharts] = useState<any>(null);
  const [integrationStatus, setIntegrationStatus] = useState<{ email: boolean; whatsapp: boolean } | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAddLeadModal, setShowAddLeadModal] = useState(false);

  const [universityUpdates] = useState<any[]>([]);

  const filteredUpdates = activeUpdateTab === "All"
    ? universityUpdates
    : universityUpdates.filter(u => u.country === activeUpdateTab);

  useEffect(() => {
    if (role === "STUDENT") {
      navigate("/student", { replace: true });
    } else if (role === "ALUMNI") {
      navigate("/alumni", { replace: true });
    } else if (role === "ALUMNI_MANAGER") {
      navigate("/alumni-manager", { replace: true });
    } else if (isAdmin || isTelecaller) {
      fetchDashboardData();
    }
  }, [role, isAdmin, isTelecaller, navigate]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      if (isTelecaller) {
        const res = await telecallerApi.dashboard.getSummary();
        setSummary(res.data);
      } else {
        const [summaryRes, chartsRes, integrationsRes] = await Promise.all([
          adminApi.dashboard.getSummary(),
          adminApi.dashboard.getCharts(),
          adminApi.workspaceIntegrations.get().catch((error) => {
            console.error("Could not check notification integrations:", error);
            return null;
          }),
        ]) as [any, any, any];
        setSummary(summaryRes.data);
        setCharts(chartsRes.data);
        setIntegrationStatus(integrationsRes ? {
          email: Boolean(integrationsRes.data?.integrations?.email?.configured),
          whatsapp: Boolean(integrationsRes.data?.integrations?.whatsapp?.configured),
        } : null);
      }
    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
    } finally {
      setLoading(false);
    }
  };

  const kpis: { title: string; value: string | number; icon: LucideIcon; tone: Tone }[] = [
    { title: "Total leads", value: summary?.totalLeads || "0", icon: Users, tone: "teal" },
    { title: "New leads today", value: summary?.newLeadsToday || "0", icon: UserPlus, tone: "teal" },
    { title: "Active students", value: summary?.activeStudents || "0", icon: GraduationCap, tone: "teal" },
    { title: "Applications submitted", value: summary?.applicationsSubmitted || "0", icon: FileText, tone: "teal" },
    { title: "Offer letters received", value: summary?.offerLettersReceived || "0", icon: FileCheck, tone: "teal" },
    { title: "Visa approved", value: summary?.visaApproved || "0", icon: CheckCircle2, tone: "teal" },
    { title: "Visa refused", value: summary?.visaRefused || "0", icon: XCircle, tone: "rose" },
    {
      title: "Revenue this month",
      value: summary?.revenueThisMonth
        ? `₹${Number(summary.revenueThisMonth).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : "₹0.00",
      icon: DollarSign,
      tone: "teal",
    },
    { title: "Pending follow-ups", value: summary?.pendingFollowUps || "0", icon: Calendar, tone: "teal" },
    { title: "Active employees", value: summary?.activeEmployees || "0", icon: Users2, tone: "teal" },
  ];

  const performanceStats = [
    { title: isTelecaller ? "Total leads" : "Students with apps", value: isTelecaller ? (summary?.totalLeads || "0") : (summary?.activeStudents || "0"), path: isTelecaller ? "/leads" : "/pipeline" },
    { title: isTelecaller ? "New leads" : "Total apps", value: isTelecaller ? (summary?.newLeadsToday || "0") : (summary?.applicationsSubmitted || "0"), path: isTelecaller ? "/queue" : "/pipeline" },
    { title: isTelecaller ? "Leads you have contacted" : "Students with offers", value: isTelecaller ? (summary?.leadsContacted || "0") : (summary?.offerLettersReceived || "0"), path: isTelecaller ? "/follow-ups" : "/pipeline" },
    { title: isTelecaller ? "Pending leads" : "Total payments done", value: isTelecaller ? (summary?.pendingLeads || "0") : (summary?.totalPayments || "0"), path: isTelecaller ? "/queue" : "/payments" },
  ];

  if (isAM) {
    return <AgentManagerDashboardPage />;
  }

  if (isAgent) {
    return <AgentDashboardPage />;
  }

  if (isCounsellor) {
    return <CounsellorDashboardPage />;
  }

  if (isVisaAgent) {
    return <VisaAgentDashboardPage />;
  }

  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const missingNotificationIntegrations = integrationStatus
    ? [!integrationStatus.whatsapp ? "WhatsApp" : null, !integrationStatus.email ? "Email" : null].filter(Boolean) as string[]
    : [];
  const workspaceSlug = routeWorkspaceSlug || localStorage.getItem("workspaceSlug");

  const actionBar = (
    <div className="flex flex-col gap-3 sm:flex-row">
      {!isTelecaller && (
        <>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-5 font-semibold text-[var(--ink)] transition hover:border-[var(--ink)]/40"
          >
            <CreditCard className="h-4 w-4" aria-hidden="true" />
            Request payment
          </button>
          <button
            onClick={() => navigate("/pipeline")}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-5 font-semibold text-[var(--ink)] transition hover:border-[var(--ink)]/40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add application
          </button>
        </>
      )}
      <button
        onClick={() => (isTelecaller ? setShowAddLeadModal(true) : navigate("/pipeline"))}
        className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,118,110,0.7)] transition hover:bg-[#0B5C56]"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {isTelecaller ? "Add lead" : "Add student"}
      </button>
    </div>
  );

  return (
    <div className={`gx-root relative min-h-screen bg-[var(--paper)] p-6 text-[var(--ink)] antialiased lg:p-8 ${isAdmin ? "space-y-8" : ""}`}>
      <style>{gxStyles}</style>

      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-white/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-8 py-6 shadow-xl ring-1 ring-[var(--line)]">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--teal)]" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--ink)]">Loading dashboard insights…</p>
          </div>
        </div>
      )}

      <header className="mb-8 flex flex-col gap-1">
        <p className="text-sm text-[var(--ink-soft)]">{today}</p>
        <h1 className="gx-display text-3xl font-medium sm:text-4xl">
          {isTelecaller ? "Your day at a glance" : "Dashboard"}
        </h1>
      </header>

      {isAdmin && missingNotificationIntegrations.length > 0 && (
        <section role="alert" className="mb-7 flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" aria-hidden="true" />
            <div>
              <h2 className="font-semibold text-amber-950">Notification integrations are not set up</h2>
              <p className="mt-1 max-w-3xl text-sm leading-6 text-amber-900">{missingNotificationIntegrations.join(" and ")} {missingNotificationIntegrations.length === 1 ? "isn't" : "aren't"} connected. {missingNotificationIntegrations.join(" and ")} notifications won't be sent until you connect your own accounts. Connect them in Settings to send notifications.</p>
            </div>
          </div>
          {workspaceSlug && <button type="button" onClick={() => navigate(`/workspace/${encodeURIComponent(workspaceSlug)}/settings?tab=integrations`)} className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-amber-900 px-4 text-sm font-semibold text-white transition hover:bg-amber-950">Connect integrations</button>}
        </section>
      )}

      {/* Admin KPI grid */}
      {isAdmin && (
        <motion.div
          variants={listVariants}
          initial={reduce ? false : "hidden"}
          animate="show"
          className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5"
        >
          {kpis.map((kpi) => (
            <motion.div
              key={kpi.title}
              variants={cardVariants}
              className="group rounded-2xl border border-[var(--line)] bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5"
            >
              <div className="mb-4 flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-105 ${
                    kpi.tone === "rose" ? "bg-rose-50 text-rose-700" : "bg-[var(--teal-tint)] text-[var(--teal)]"
                  }`}
                >
                  <kpi.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <TrendingUp className="h-4 w-4 text-[var(--teal)] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
              </div>
              <p className="text-sm text-[var(--ink-soft)]">{kpi.title}</p>
              <p className="gx-display mt-1 text-2xl font-medium tabular-nums">{kpi.value}</p>
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* Admin charts */}
      {isAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-[var(--line)] bg-white p-6 lg:col-span-2">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="gx-display text-xl font-medium">Leads vs conversions</h2>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">Monthly performance overview</p>
              </div>
              <select
                aria-label="Chart period"
                className="rounded-lg border border-[var(--line)] bg-white px-3 py-2 text-sm font-medium outline-none focus:border-[var(--teal)]"
              >
                <option>Last 6 months</option>
                <option>Last year</option>
              </select>
            </div>
            <div className="flex h-72 items-center justify-center rounded-xl bg-[var(--paper)]">
              {charts?.leadsVsConversions && charts.leadsVsConversions.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.leadsVsConversions} margin={{ top: 16, right: 16, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4DED3" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#4B5566" }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: "#4B5566" }} />
                    <Tooltip
                      cursor={{ fill: "rgba(20,33,61,0.04)" }}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E4DED3", boxShadow: "0 8px 24px -8px rgba(20,33,61,0.2)" }}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="leads" name="Total leads" fill="#14213D" radius={[6, 6, 0, 0]} barSize={18} />
                    <Bar dataKey="conversions" name="Conversions" fill="#0F766E" radius={[6, 6, 0, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-center">
                  <BarChart3 className="mx-auto mb-2 h-10 w-10 text-[var(--line)]" aria-hidden="true" />
                  <p className="text-sm font-medium text-[var(--ink-soft)]">Loading chart data…</p>
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--line)] bg-white p-6">
            <h2 className="gx-display mb-6 text-xl font-medium">Team ranking</h2>
            <div className="space-y-5">
              {(charts?.teamRanking || summary?.topPerformers || []).length > 0 ? (
                (charts?.teamRanking || summary?.topPerformers).map((performer: any, i: number) => (
                  <div key={i} className="flex items-center gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--teal-tint)] text-sm font-semibold text-[var(--teal)]">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-3">
                        <p className="truncate text-sm font-semibold">{performer.name}</p>
                        <span className="text-sm font-semibold tabular-nums text-[var(--ink-soft)]">{performer.score}%</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--paper)]">
                        <motion.div
                          className="h-full rounded-full bg-[var(--teal)]"
                          initial={reduce ? false : { width: 0 }}
                          animate={{ width: `${performer.score}%` }}
                          transition={{ duration: 0.9, delay: 0.1 * i, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-[var(--ink-soft)]">No performance data available yet.</p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Top actions */}
      <div className="mb-8">{actionBar}</div>

      {showPaymentModal && <PaymentRequestModal onClose={() => setShowPaymentModal(false)} />}
      <AddLeadModal isOpen={showAddLeadModal} onClose={() => setShowAddLeadModal(false)} />

      {isAdmin ? (
        <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          <div className="flex items-center gap-4 border-b border-[var(--line)] bg-[var(--paper)] p-8">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--ink)] text-white">
              <FileCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="gx-display text-2xl font-medium">Administrator manual</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">A guide to everything you can do in your workspace.</p>
            </div>
          </div>

          <motion.div
            variants={listVariants}
            initial={reduce ? false : "hidden"}
            animate="show"
            className="grid grid-cols-1 gap-px bg-[var(--line)] md:grid-cols-2 lg:grid-cols-3"
          >
            {[
              { title: "Analytics & dashboard", icon: BarChart3, desc: "Monitor overall business KPIs, team rankings, lead conversion charts, and daily active users in real time." },
              { title: "User management", icon: Users, desc: "Add, edit, and disable users across all roles (agents, counsellors, telecallers, and more). Assign roles and manage permissions." },
              { title: "Lead pipeline", icon: Filter, desc: "Track every lead from new to converted. Reassign leads between telecallers, filter by priority, and monitor follow-ups." },
              { title: "Application processing", icon: FileText, desc: "Review student applications, track offer letters, update university statuses, and process documents submitted by students." },
              { title: "Visa operations", icon: CheckCircle2, desc: "Monitor visa application statuses, approve visa grants, and manage the visa pipeline alongside visa agents." },
              { title: "Financials & payments", icon: DollarSign, desc: "Track total revenue, approve payment requests, generate invoices, and manage agent commissions." },
              { title: "Marketing & offers", icon: Gift, desc: "Upload promotional materials, manage partner university offers, and broadcast announcements to agents." },
              { title: "Notifications & alerts", icon: Info, desc: "Send system-wide alerts, configure automated WhatsApp triggers, and monitor notification delivery logs." },
              { title: "System settings", icon: RotateCcw, desc: "Configure global platform settings, update company profiles, and manage integrations." },
            ].map((feature) => (
              <motion.article key={feature.title} variants={cardVariants} className="group bg-white p-6 transition-colors hover:bg-[var(--paper)]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)] transition-transform duration-300 group-hover:scale-105">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{feature.desc}</p>
              </motion.article>
            ))}
          </motion.div>
        </section>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          {/* Main column */}
          <div className="flex min-w-0 flex-col gap-6">
            {/* Performance */}
            <section className="rounded-2xl border border-[var(--line)] bg-white">
              <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-5">
                <h2 className="gx-display text-xl font-medium">Your performance</h2>
                <button
                  type="button"
                  aria-label="About this section"
                  className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                >
                  <HelpCircle className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <motion.div
                variants={listVariants}
                initial={reduce ? false : "hidden"}
                animate="show"
                className="grid grid-cols-1 gap-4 p-6 md:grid-cols-2 xl:grid-cols-4"
              >
                {performanceStats.map((stat) => (
                  <motion.button
                    key={stat.title}
                    type="button"
                    variants={cardVariants}
                    onClick={() => navigate(stat.path)}
                    className="group relative overflow-hidden rounded-xl border border-[var(--line)] p-5 text-left transition hover:-translate-y-0.5 hover:border-[var(--teal)]/40 hover:shadow-md hover:shadow-slate-900/5"
                  >
                    <span className="absolute inset-y-4 left-0 w-1 rounded-r-full bg-[var(--teal)]" aria-hidden="true" />
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm text-[var(--ink-soft)]">{stat.title}</span>
                      <MoreVertical className="h-4 w-4 shrink-0 text-[var(--ink-soft)] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
                    </div>
                    <span className="gx-display mt-3 block text-3xl font-medium tabular-nums">{stat.value}</span>
                  </motion.button>
                ))}
              </motion.div>
            </section>

            {/* Tasks */}
            <section className="min-h-[420px] rounded-2xl border border-[var(--line)] bg-white">
              {isTelecaller ? (
                <>
                  <div className="border-b border-[var(--line)] px-6 py-5">
                    <h2 className="gx-display text-xl font-medium">Task breakdown</h2>
                    <p className="mt-1 text-sm text-[var(--ink-soft)]">Your tasks by status and priority</p>
                  </div>
                  <motion.div
                    variants={listVariants}
                    initial={reduce ? false : "hidden"}
                    animate="show"
                    className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2"
                  >
                    <TaskBreakdownCard title="Pending" icon={Hourglass} tone="text-amber-700" data={summary?.pending} />
                    <TaskBreakdownCard title="Completed" icon={CheckCircle} tone="text-[var(--teal)]" data={summary?.completed} />
                    <TaskBreakdownCard title="Missed" icon={PhoneMissed} tone="text-violet-700" data={summary?.missed} />
                    <TaskBreakdownCard title="Rejected" icon={XOctagon} tone="text-rose-700" data={summary?.rejected} />
                  </motion.div>
                </>
              ) : (
                <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
                  <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-[var(--paper)]">
                    <Search className="h-9 w-9 text-[var(--ink-soft)]" aria-hidden="true" />
                    <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-[var(--line)]">
                      {!reduce && (
                        <span className="absolute h-3 w-3 animate-ping rounded-full bg-[var(--teal)] opacity-40" aria-hidden="true" />
                      )}
                      <span className="h-2.5 w-2.5 rounded-full bg-[var(--teal)]" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="gx-display text-2xl font-medium">No pending tasks</h3>
                  <p className="mt-2 max-w-sm leading-7 text-[var(--ink-soft)]">
                    You have completed all the tasks that need your attention right now.
                  </p>
                  <button
                    onClick={() => navigate("/pipeline")}
                    className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add student
                  </button>
                </div>
              )}
            </section>
          </div>

          {/* Sidebar */}
          <aside className="flex min-w-0 flex-col">
            {isTelecaller ? (
              <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                <div className="flex items-center gap-3 border-b border-[var(--line)] bg-[var(--paper)] px-6 py-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ink)] text-white">
                    <HelpCircle className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="gx-display text-lg font-medium">Telecaller manual</h2>
                    <p className="text-sm text-[var(--ink-soft)]">Your quick-start guide to SOZO CRM</p>
                  </div>
                </div>

                <div className="max-h-[640px] space-y-8 overflow-y-auto p-6">
                  <div>
                    <p className="mb-4 flex items-center gap-2 text-sm font-semibold">
                      <Rocket className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                      Quick start
                    </p>
                    <ol className="space-y-3">
                      {[
                        "Log in with your GX ID and password on the login page.",
                        "Your dashboard loads with today's stats.",
                        'Click "Add lead" to register a new prospective student.',
                        "Go to Queue to see leads assigned to you and call them.",
                        "Log a follow-up after every call to track progress.",
                      ].map((text, index) => (
                        <li key={text} className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--teal)] text-xs font-semibold text-white">
                            {index + 1}
                          </span>
                          <span className="text-sm leading-6 text-[var(--ink-soft)]">{text}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <p className="mb-4 flex items-center gap-2 text-sm font-semibold">
                      <ClipboardList className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                      Key features
                    </p>
                    <div className="space-y-3">
                      {[
                        { icon: Users, title: "Dashboard", desc: "View your daily stats: total leads, new leads, leads you've contacted, and pending count." },
                        { icon: Plus, title: "Add lead", desc: "Use Add lead on the dashboard to register a lead. Fill in name, phone, country of interest, and source." },
                        { icon: Clock, title: "Lead queue", desc: "Find all leads assigned to you in the Queue page. Each card shows priority and call status." },
                        { icon: CheckCircle, title: "Follow-ups", desc: "After calling a lead, tap Add follow-up on their card. Set the next call date, notes, and outcome." },
                        { icon: FileText, title: "Lead status", desc: "Update status to Pending, Interested, Not interested, Converted, or Rejected from the lead detail screen." },
                        { icon: BarChart3, title: "Task breakdown", desc: "See pending, completed, missed, and rejected follow-ups by priority in the Task breakdown panel." },
                      ].map(({ icon: Icon, title, desc }) => (
                        <div key={title} className="flex gap-3 rounded-xl border border-[var(--line)] p-4 transition hover:border-[var(--teal)]/40">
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
                  </div>

                  <div>
                    <p className="mb-4 flex items-center gap-2 text-sm font-semibold">
                      <Lightbulb className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                      Pro tips
                    </p>
                    <ul className="space-y-3">
                      {[
                        "Update the lead status after every call. It keeps your queue clean.",
                        "High-priority leads appear at the top of your queue. Call them first.",
                        "Use the next call date in a follow-up to remind yourself to call back.",
                        "If a lead is unreachable three times, mark it as Missed so the admin is aware.",
                      ].map((tip) => (
                        <li key={tip} className="flex items-start gap-3 text-sm leading-6 text-[var(--ink-soft)]">
                          <Sparkles className="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--amber)]" aria-hidden="true" />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            ) : (
              <section className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
                <div className="border-b border-[var(--line)] p-6">
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <h2 className="gx-display text-xl font-medium">University updates</h2>
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[var(--teal)] transition hover:bg-[var(--teal-tint)]"
                    >
                      <Info className="h-4 w-4" aria-hidden="true" />
                      How it works
                    </button>
                  </div>
                  <div role="tablist" aria-label="Filter updates by country" className="flex gap-2 overflow-x-auto pb-1">
                    {["All", "Canada", "USA", "UK", "Ireland", "Others"].map((tab) => {
                      const isActive = activeUpdateTab === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setActiveUpdateTab(tab)}
                          className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition ${
                            isActive
                              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                              : "border-[var(--line)] bg-white text-[var(--ink-soft)] hover:border-[var(--ink)]/40 hover:text-[var(--ink)]"
                          }`}
                        >
                          {tab}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="max-h-[600px] flex-1 overflow-y-auto">
                  {filteredUpdates.map((update, i) => (
                    <article key={i} className="group border-b border-[var(--line)] p-6 transition-colors last:border-0 hover:bg-[var(--paper)]">
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-[var(--ink-soft)]">{update.country}</span>
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">{update.type}</span>
                      </div>
                      <h3 className="font-semibold transition-colors group-hover:text-[var(--teal)]">{update.title}</h3>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--ink-soft)]">{update.description}</p>
                      <p className="mt-4 text-xs text-[var(--ink-soft)]">{update.date}</p>
                    </article>
                  ))}
                  {filteredUpdates.length === 0 && (
                    <div className="px-6 py-14 text-center">
                      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-soft)]">
                        <RotateCcw className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <p className="text-sm font-semibold">No recent updates</p>
                      <p className="mt-1 text-sm text-[var(--ink-soft)]">New university news will appear here.</p>
                    </div>
                  )}
                </div>
              </section>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

function TaskBreakdownCard({
  title,
  icon: Icon,
  tone,
  data,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  data?: { low?: number; medium?: number; high?: number };
}) {
  const low = data?.low ?? 0;
  const medium = data?.medium ?? 0;
  const high = data?.high ?? 0;
  const total = low + medium + high;

  return (
    <motion.div variants={cardVariants} className="rounded-xl border border-[var(--line)] p-5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-semibold">
          <Icon className={`h-4 w-4 ${tone}`} aria-hidden="true" />
          {title}
        </span>
        <span className="gx-display text-2xl font-medium tabular-nums">{total}</span>
      </div>
      <dl className="mt-4 space-y-2 text-sm">
        {[
          { label: "Low", value: low },
          { label: "Medium", value: medium },
          { label: "High", value: high },
        ].map((row) => (
          <div key={row.label} className="flex items-center justify-between">
            <dt className="text-[var(--ink-soft)]">{row.label}</dt>
            <dd className="font-semibold tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </motion.div>
  );
}
