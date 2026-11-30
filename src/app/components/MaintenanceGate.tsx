import { useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { Wrench } from "lucide-react";
import { publicPlatformApi } from "../../lib/api";

export function MaintenanceGate() {
  const location = useLocation();
  const [maintenance, setMaintenance] = useState<{ enabled: boolean; message: string }>({ enabled: false, message: "" });
  const isSuperAdmin = localStorage.getItem("userRole") === "SUPER_ADMIN";

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        const response: any = await publicPlatformApi.getMaintenanceStatus();
        if (active) {
          const next = response.data || { enabled: false, message: "" };
          setMaintenance((current) => {
            if (current.enabled && !next.enabled) window.dispatchEvent(new CustomEvent("platform-maintenance-off"));
            return next;
          });
        }
      } catch {
        // Keep the last known state; API requests remain protected on the server.
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  if (!maintenance.enabled || isSuperAdmin || location.pathname === "/login") return <Outlet />;

  return (
    <main className="grid min-h-screen place-items-center bg-[var(--paper)] px-5 py-12">
      <section className="w-full max-w-xl rounded-[2rem] border border-[var(--line)] bg-white p-8 text-center shadow-xl shadow-slate-900/5 sm:p-12">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]"><Wrench className="h-7 w-7" aria-hidden="true" /></span>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.18em] text-[var(--teal)]">SOZO CRM · Scheduled maintenance</p>
        <h1 className="gx-display mt-3 text-4xl font-medium text-[var(--ink)]">We’ll be back shortly.</h1>
        <p className="mx-auto mt-4 max-w-md leading-7 text-[var(--ink-soft)]">{maintenance.message || "We are performing scheduled maintenance. Please try again soon."}</p>
        <p className="mt-8 text-sm text-[var(--ink-soft)]">Need platform access? <Link to="/login" className="font-semibold text-[var(--teal)] underline underline-offset-4">Administrator sign in</Link></p>
      </section>
    </main>
  );
}
