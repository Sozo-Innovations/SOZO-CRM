import { NavLink } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserCheck,
  FileText,
  MessageSquare,
  Headset,
  Settings,
  ShieldCheck,
  Briefcase,
  Video,
  PhoneCall,
  BarChart3,
  Users2,
  Clock,
  KanbanSquare,
  CreditCard,
  Gift,
  BellRing,
  PieChart,
  Plus,
  UserPlus,
  LogOut,
} from "lucide-react";
import { useState } from "react";
import { authApi } from "../../../lib/api";
import { AgentAddLeadModal } from "../modals/AgentAddLeadModal";
import { AddStudentModal } from "../modals/AddStudentModal";

const adminNavGroups = [
  {
    group: "Dashboard & Analytics",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/analytics", label: "Charts Section", icon: BarChart3 },
    ],
  },
  {
    group: "User & Team Management",
    items: [
      { path: "/users", label: "User Management", icon: Users2 },
      { path: "/tracking", label: "Employee Tracking", icon: Clock },
      { path: "/telecaller-stats", label: "Telecaller Analytics", icon: Headset },
      { path: "/counsellor-panel", label: "Counsellor Panel", icon: UserCheck },
      { path: "/agent-panel", label: "Agent / Agent Manager", icon: ShieldCheck },
      { path: "/alumni-managers", label: "Alumni Managers", icon: GraduationCap },
    ],
  },
  {
    group: "Core Operations",
    items: [
      { path: "/student-registrations", label: "Student Registrations", icon: UserCheck },
      { path: "/leads", label: "Lead Management", icon: PhoneCall },
      { path: "/ai-calling", label: "AI Calling", icon: Headset },
      { path: "/pipeline", label: "Student Pipeline", icon: KanbanSquare },
      { path: "/visa-panel", label: "Visa Panel", icon: Briefcase },
      { path: "/payments", label: "Payment Panel", icon: CreditCard },
    ],
  },
  {
    group: "Content & Partners",
    items: [
      { path: "/partner-offers", label: "Partner Offers", icon: Gift },
      { path: "/documents", label: "Document Center", icon: FileText },
    ],
  },
  {
    group: "Engagement & Tools",
    items: [
      { path: "/alerts", label: "Alerts & Reminders", icon: BellRing },
      { path: "/settings", label: "Settings Panel", icon: Settings },
    ],
  },
];

const agentManagerNavGroups = [
  {
    group: "Primary",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/agents", label: "My Agents", icon: UserCheck },
      { path: "/agent-panel", label: "Add Agent", icon: UserPlus },
      { path: "/leads", label: "My Leads", icon: Users },
      { path: "/students", label: "My Students", icon: GraduationCap },
      { path: "#add-lead", label: "Add Lead", icon: Plus },
    ],
  },
  {
    group: "Operations",
    items: [
      { path: "/follow-ups", label: "Follow-ups", icon: Clock },
      { path: "/alerts", label: "Alerts", icon: BellRing },
      { path: "/analytics", label: "Analytics", icon: BarChart3 },
      { path: "/reports", label: "Reports", icon: PieChart },
    ],
  },
  {
    group: "System",
    items: [
      { path: "/notifications", label: "Notifications", icon: BellRing },
      { path: "/profile", label: "Profile", icon: Users },
      { path: "/settings", label: "Settings", icon: Settings },
      { path: "/logout", label: "Logout", icon: LogOut },
    ],
  },
];

const agentNavGroups = [
  {
    group: "Primary",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "#add-lead", label: "Add Lead", icon: Plus },
      { path: "/leads", label: "My Leads", icon: Users },
      { path: "/students", label: "My Students", icon: GraduationCap },
      { path: "/commissions", label: "Commissions", icon: CreditCard },
      { path: "/applications/status", label: "Application Status", icon: KanbanSquare },
    ],
  },
  {
    group: "Features",
    items: [
      { path: "/offers", label: "Offers & Benefits", icon: Gift },
      { path: "/my-business", label: "My Business", icon: Briefcase },
    ],
  },
  {
    group: "System",
    items: [
      { path: "/notifications", label: "Notifications", icon: BellRing },
      { path: "/profile", label: "Profile", icon: UserCheck },
      { path: "/settings", label: "Settings", icon: Settings },
      { path: "/logout", label: "Logout", icon: LogOut },
    ],
  },
];

const telecallerNavGroups = [
  {
    group: "Operations",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/leads", label: "All Leads", icon: PhoneCall },
      { path: "/ai-calling", label: "AI Calling", icon: Headset },
      { path: "/assigned-leads", label: "Assigned Leads", icon: Users },
      { path: "/queue", label: "Lead Queue", icon: Clock },
      { path: "/follow-ups", label: "Follow-ups", icon: Clock },
      { path: "/ai-calling", label: "AI Calling", icon: Headset },
    ],
  },
  {
    group: "System",
    items: [{ path: "/logout", label: "Logout", icon: LogOut }],
  },
];

const counsellorNavGroups = [
  {
    group: "Operations",
    items: [
      { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { path: "/students", label: "My Students", icon: GraduationCap },
      { path: "/pipeline", label: "Pipeline", icon: KanbanSquare },
      { path: "/follow-ups", label: "Follow-ups", icon: Clock },
    ],
  },
  {
    group: "Tools & Resources",
    items: [
      { path: "/messages", label: "Chats", icon: MessageSquare },
      { path: "/webinars", label: "Webinars", icon: Video },
    ],
  },
  {
    group: "System",
    items: [
      { path: "/settings", label: "Settings", icon: Settings },
      { path: "/logout", label: "Logout", icon: LogOut },
    ],
  },
];

const consoleLabels: Record<string, string> = {
  ADMIN: "Admin console",
  AGENT_MANAGER: "Agent manager console",
  AGENT: "Agent console",
  COUNSELLOR: "Counsellor console",
  TELECALLER: "Telecaller console",
};

const roleLabels: Record<string, string> = {
  ADMIN: "Administrator",
  AGENT_MANAGER: "Agent manager",
  AGENT: "Agent",
  COUNSELLOR: "Counsellor",
  TELECALLER: "Telecaller",
};

const sidebarStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-sidebar {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-sidebar .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-sidebar :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 12px;
  }
`;

const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.03, delayChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, x: -8 },
  show: { opacity: 1, x: 0, transition: { duration: 0.3, ease: "easeOut" as const } },
};

export function Sidebar() {
  const reduce = useReducedMotion();
  const [showAddModal, setShowAddModal] = useState(false);
  const role = localStorage.getItem("userRole") || "ADMIN";
  const navGroups = role === "ADMIN"
    ? adminNavGroups
    : role === "AGENT_MANAGER"
      ? agentManagerNavGroups
      : role === "COUNSELLOR"
        ? counsellorNavGroups
        : role === "TELECALLER"
          ? telecallerNavGroups
          : agentNavGroups;

  if (role !== "ADMIN" && role !== "AGENT_MANAGER" && role !== "AGENT" && role !== "COUNSELLOR" && role !== "TELECALLER") return null;

  const isAgent = role === "AGENT";
  const isAM = role === "AGENT_MANAGER";
  const userName = localStorage.getItem("userName") || "";
  const gxId = localStorage.getItem("gxId") || "";
  const initials =
    userName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "SC";

  return (
    <aside className="gx-sidebar flex h-full w-72 flex-col border-r border-[var(--line)] bg-white text-[var(--ink)]">
      <style>{sidebarStyles}</style>

      {/* Brand */}
      <div className="border-b border-[var(--line)] px-6 py-5">
        <div className="gx-display flex items-center gap-2.5 text-xl font-semibold">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--teal)]" aria-hidden="true" />
          SOZO CRM
        </div>
        <p className="mt-1 text-xs text-[var(--ink-soft)]">
          {consoleLabels[role] ?? "Console"}
        </p>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-6">
        <motion.div
          variants={listVariants}
          initial={reduce ? false : "hidden"}
          animate="show"
          className="space-y-7"
        >
          {navGroups.map((group) => (
            <motion.div key={group.group} variants={itemVariants}>
              <h3 className="mb-2 px-3 text-xs font-semibold text-[var(--ink-soft)]">
                {group.group}
              </h3>
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === "/dashboard"}
                      onClick={async (e) => {
                        if (item.path === "/logout") {
                          e.preventDefault();
                          await authApi.logout();
                          window.location.href = "/login";
                        } else if (item.path === "#add-lead") {
                          e.preventDefault();
                          setShowAddModal(true);
                        }
                      }}
                      className={({ isActive }) =>
                        `group relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200 ${
                          isActive
                            ? "text-[var(--ink)]"
                            : "text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <>
                              <motion.span
                                layoutId="sidebar-active-bg"
                                className="absolute inset-0 rounded-xl bg-[var(--teal-tint)]"
                                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                              />
                              <motion.span
                                layoutId="sidebar-active-bar"
                                className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[var(--teal)]"
                                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                              />
                            </>
                          )}
                          <item.icon
                            className={`relative h-[18px] w-[18px] shrink-0 transition-colors ${
                              isActive ? "text-[var(--teal)]" : "text-[var(--ink-soft)] group-hover:text-[var(--ink)]"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="relative flex-1 truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </motion.div>
      </nav>

      {/* Signed-in user */}
      <div className="border-t border-[var(--line)] p-4">
        <div className="flex items-center gap-3 rounded-xl bg-[var(--paper)] p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-sm font-semibold text-white">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{userName || "Signed in"}</p>
            <p className="truncate text-xs text-[var(--ink-soft)]">
              {roleLabels[role] ?? role}
              {gxId ? ` · ${gxId}` : ""}
            </p>
          </div>
        </div>
      </div>

      {(isAgent || isAM) ? (
        <AgentAddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
      ) : (
        <AddStudentModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
      )}
    </aside>
  );
}
