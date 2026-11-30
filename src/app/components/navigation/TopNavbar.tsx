import { Calendar, Clock3, LogOut, Menu, Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { NotificationBell } from "../notifications/NotificationBell";
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { adminApi, authApi, userApi } from "../../../lib/api";
import { formatSubscriptionRemaining, isSubscriptionExpired, type SubscriptionInfo } from "../../utils/subscriptionTime";

interface TopNavbarProps {
  onMenuClick?: () => void;
}

const roleLabels: Record<string, string> = {
  ADMIN: "Administrator",
  AGENT_MANAGER: "Agent manager",
  AGENT: "Agent",
  COUNSELLOR: "Counsellor",
  TELECALLER: "Telecaller",
  VISA_AGENT: "Visa agent",
};

const roleInitials: Record<string, string> = {
  ADMIN: "AD",
  AGENT_MANAGER: "AM",
  COUNSELLOR: "CO",
  VISA_AGENT: "VA",
  AGENT: "AG",
};

const navbarStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-topnav {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-topnav .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-topnav :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 12px;
  }
`;

export function TopNavbar({ onMenuClick }: TopNavbarProps) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [profile, setProfile] = useState<any>(null);
  const [subscriptionNow, setSubscriptionNow] = useState(Date.now());

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const currentRole = localStorage.getItem("userRole");
        const res: any = currentRole === "ADMIN"
          ? await adminApi.auth.me().catch(() => null)
          : await userApi.getProfile().catch(() => null);
        if (res?.data) {
          setProfile(res.data);
          if (res.data._id) localStorage.setItem("userId", res.data._id);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchProfile();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setSubscriptionNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleSubscriptionUpdate = (event: Event) => {
      const detail = (event as CustomEvent<SubscriptionInfo>).detail;
      setProfile((current: any) => current ? { ...current, subscription: detail } : current);
      setSubscriptionNow(Date.now());
    };
    window.addEventListener("workspace-subscription-updated", handleSubscriptionUpdate);
    return () => window.removeEventListener("workspace-subscription-updated", handleSubscriptionUpdate);
  }, []);

  const role = localStorage.getItem("userRole") || "ADMIN";
  const isStaff = role === "ADMIN" || role === "AGENT_MANAGER" || role === "AGENT" || role === "COUNSELLOR" || role === "TELECALLER" || role === "VISA_AGENT";
  const isVisaAgent = role === "VISA_AGENT";
  const subscription: SubscriptionInfo = profile?.subscription || null;
  const subscriptionRemaining = formatSubscriptionRemaining(subscription?.expiresAt, subscriptionNow);
  const subscriptionExpired = isSubscriptionExpired(subscription?.expiresAt, subscriptionNow);

  const handleLogout = async () => {
    await authApi.logout();
    navigate("/login");
  };

  const today = new Date().toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const displayName: string = profile?.name || roleLabels[role] || "Agent";
  const avatarText = profile?.name
    ? profile.name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part: string) => part[0])
        .join("")
        .toUpperCase()
    : roleInitials[role] || "AG";

  return (
    <motion.header
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="gx-topnav sticky top-0 z-50 flex h-16 items-center justify-between gap-3 border-b border-[var(--line)] bg-white/90 px-4 text-[var(--ink)] backdrop-blur sm:px-6"
    >
      <style>{navbarStyles}</style>

      <div className="flex min-w-0 items-center gap-2">
        {/* Mobile menu button */}
        {isStaff && (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)] lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        )}

        {/* Wordmark: always on non-staff views, mobile only for staff (the sidebar carries it on desktop) */}
        <div className={`${isStaff ? "flex lg:hidden" : "flex"} items-center gap-2.5`}>
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--teal)]" aria-hidden="true" />
          <span className="gx-display text-lg font-semibold">SOZO CRM</span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        {role === "ADMIN" && (
          <div
            title={subscription?.expiresAt ? `Subscription expires ${new Date(subscription.expiresAt).toLocaleString()}` : "No subscription expiry date is recorded"}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold tabular-nums sm:gap-2 sm:px-3 sm:text-sm ${subscriptionExpired ? "bg-rose-50 text-rose-700" : "bg-[var(--teal-tint)] text-[var(--teal)]"}`}
            aria-label={`Subscription remaining time: ${subscriptionRemaining}`}
          >
            <Clock3 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="max-w-[112px] truncate sm:max-w-none">{subscriptionRemaining}</span>
          </div>
        )}

        {isVisaAgent && (
          <Link
            to="/visa-agent/clients/create"
            className="hidden min-h-11 items-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,118,110,0.7)] transition hover:-translate-y-0.5 hover:bg-[#0B5C56] lg:flex"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Quick create client
          </Link>
        )}

        <div className="hidden items-center gap-2 rounded-xl bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink-soft)] lg:flex">
          <Calendar className="h-4 w-4" aria-hidden="true" />
          <span className="font-medium tabular-nums">{today}</span>
        </div>

        <NotificationBell />

        <div className="mx-1 hidden h-8 w-px bg-[var(--line)] sm:block" aria-hidden="true" />

        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-sm font-semibold text-white">
            {avatarText}
          </span>
          <div className="hidden min-w-0 sm:block">
            <p className="max-w-[160px] truncate text-sm font-semibold leading-5">{displayName}</p>
            <button
              type="button"
              onClick={handleLogout}
              className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs font-semibold text-[var(--teal)] transition hover:underline underline-offset-4"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
          {/* Compact sign-out for small screens */}
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)] sm:hidden"
          >
            <LogOut className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.header>
  );
}
