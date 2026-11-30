import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import { Bell, Briefcase, CheckCircle2, ChevronDown, Clock3, Copy, CreditCard, Download, ExternalLink, FileText, Loader2, Lock, Mail, MessageCircle, Upload, Users2 } from "lucide-react";
import { toast } from "sonner";
import { adminApi, amApi, agentApi, alumniManagerApi, studentPortalApi, alumniApi, visaAgentApi, authApi, counsellorApi, notificationApi, workspaceSubscriptionApi } from "../../lib/api";
import { PushNotificationToggle } from "../components/notifications/PushNotificationToggle";
import { SmoothInput } from "@/app/components/ui/smooth-input";
import { formatSubscriptionRemaining, isSubscriptionExpired, type SubscriptionInfo } from "../utils/subscriptionTime";

/* ---------- Shared styles and primitives ---------- */

const inputClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10 disabled:cursor-not-allowed disabled:bg-[var(--paper)] disabled:text-[var(--ink-soft)]";
const primaryBtn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60";
const outlineBtn = "inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-semibold">{label}{children}</label>;
}

function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-6">
      <h2 className="gx-display text-2xl font-medium sm:text-3xl">{title}</h2>
      {description && <p className="mt-2 text-[15px] leading-7 text-[var(--ink-soft)]">{description}</p>}
    </div>
  );
}

function Notice({ tone, children }: { tone: "success" | "error"; children: ReactNode }) {
  return tone === "success" ? (
    <p role="status" className="mb-6 flex items-center gap-3 rounded-2xl bg-[var(--teal-tint)] p-4 text-sm font-medium text-[var(--teal)]">
      <CheckCircle2 className="h-5 w-5 shrink-0" />
      {children}
    </p>
  ) : (
    <p role="alert" className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {children}
    </p>
  );
}

function Switch({ checked, onChange, labelledBy }: { checked: boolean; onChange: () => void; labelledBy: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelledBy}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${checked ? "bg-[var(--teal)]" : "bg-slate-300"}`}
    >
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`} />
    </button>
  );
}

const footerClass = "mt-8 border-t border-[var(--line)] pt-6";

/* ---------- Page ---------- */

export function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get("tab") || "notifications");
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Settings should never crash if localStorage is empty or unavailable.
  const role = (() => {
    try {
      return localStorage.getItem("userRole");
    } catch {
      return null;
    }
  })();

  const tabs = [
    { id: "notifications", label: "Notifications", icon: Bell },
    ...(role === "ADMIN" ? [{ id: "integrations", label: "Integrations", icon: MessageCircle }, { id: "billing", label: "Subscription", icon: CreditCard }] : []),
    ...(role === "AGENT" ? [{ id: "business", label: "Business profile", icon: Briefcase }] : []),
    { id: "security", label: "Security", icon: Lock },
  ];

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  useEffect(() => {
    fetchProfile();
  }, []);

  const selectTab = (id: string) => {
    setActiveTab(id);
    setSearchParams({ tab: id }, { replace: true });
  };

  const fetchProfile = async () => {
    setLoading(true);
    const fallback = () => ({
      name: localStorage.getItem("userName") || "Counsellor",
      gxId: localStorage.getItem("gxId") || "",
      role: localStorage.getItem("userRole") || "COUNSELLOR",
      email: localStorage.getItem("userEmail") || "",
      phone: localStorage.getItem("userPhone") || "",
    });
    try {
      const currentRole = localStorage.getItem("userRole");
      let res: any;
      if (currentRole === "COUNSELLOR") res = await counsellorApi.getProfile().catch(() => null);
      else if (currentRole === "ADMIN") res = await adminApi.auth.me().catch(() => null);
      else if (currentRole === "AGENT_MANAGER") res = await amApi.profile.get().catch(() => null);
      else if (currentRole === "AGENT") res = await agentApi.auth.me().catch(() => null);
      else if (currentRole === "ALUMNI_MANAGER") res = await alumniManagerApi.auth.me().catch(() => null);
      else if (currentRole === "ALUMNI") res = await alumniApi.profile.get().catch(() => null);
      else if (currentRole === "STUDENT") res = await studentPortalApi.profile.get().catch(() => null);
      else if (currentRole === "VISA_AGENT") res = await visaAgentApi.me().catch(() => null);
      else res = await adminApi.auth.me().catch(() => null);

      setProfile(res && (res.data || res.name || res.email) ? res.data || res : fallback());
    } catch (err) {
      console.error("Failed to fetch profile:", err);
      setProfile(fallback());
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="gx-app min-h-full bg-[var(--paper)] p-4 text-[var(--ink)] antialiased sm:p-6 lg:p-8">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
      `}</style>

      <div className="mx-auto max-w-6xl">
        <h1 className="gx-display text-3xl font-medium sm:text-4xl">Settings</h1>
        <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Manage your account and how you're notified.</p>

        <div className="mt-8 flex flex-col gap-4 lg:flex-row lg:gap-6">
          {/* Tab navigation */}
          <nav aria-label="Settings sections" className="shrink-0 rounded-3xl border border-[var(--line)] bg-white p-2 lg:w-64 lg:self-start lg:p-3">
            <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
              {tabs.map(({ id, label, icon: Icon }) => (
                <li key={id} className="shrink-0 lg:shrink">
                  <button
                    type="button"
                    onClick={() => selectTab(id)}
                    aria-current={activeTab === id ? "page" : undefined}
                    className={`flex min-h-11 w-full items-center gap-3 whitespace-nowrap rounded-2xl px-4 text-sm font-semibold transition ${activeTab === id ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)] hover:bg-[var(--paper)] hover:text-[var(--ink)]"}`}
                  >
                    <Icon className="h-5 w-5" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Content */}
          <div className="min-w-0 flex-1 rounded-3xl border border-[var(--line)] bg-white p-5 sm:p-8">
            {activeTab === "profile" && (loading || !profile ? <ContentSkeleton /> : <ProfileSettings key={profile._id || profile.gxId || "profile"} profile={profile} />)}
            {activeTab === "business" && <BusinessSettings />}
            {activeTab === "notifications" && <NotificationSettings />}
            {activeTab === "integrations" && role === "ADMIN" && <WorkspaceIntegrationsSettings />}
            {activeTab === "security" && <SecuritySettings />}
            {activeTab === "preferences" && <PreferencesSettings />}
            {activeTab === "billing" && <BillingSettings subscription={profile?.subscription || null} loading={loading} />}
            {activeTab === "team" && <TeamSettings />}
            {activeTab === "organization" && <OrganizationSettings />}
          </div>
        </div>
      </div>
    </div>
  );
}

function ContentSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <div className="h-8 w-1/3 animate-pulse rounded-full bg-[var(--paper)]" />
      <div className="h-12 animate-pulse rounded-xl bg-[var(--paper)]" />
      <div className="h-12 animate-pulse rounded-xl bg-[var(--paper)]" />
    </div>
  );
}

/* ---------- Sections ---------- */

function ProfileSettings({ profile }: { profile: any }) {
  const initials = profile?.name ? profile.name.split(" ").filter(Boolean).slice(0, 2).map((n: string) => n[0]).join("").toUpperCase() : "AD";
  return (
    <div>
      <SectionHeader title="Profile" description="Your personal details." />
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[var(--teal-tint)] text-2xl font-semibold text-[var(--teal)]">
            {profile?.profileImage ? <img src={profile.profileImage} alt="Profile" className="h-full w-full object-cover" /> : initials}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className={outlineBtn}>Change photo</button>
            <button type="button" className="min-h-10 rounded-full px-4 text-sm font-semibold text-rose-600 transition hover:bg-rose-50">Remove</button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name"><SmoothInput type="text" autoComplete="name" defaultValue={profile?.name || ""} className={inputClass} /></Field>
          <Field label="GlobX ID"><SmoothInput type="text" defaultValue={profile?.gxId || ""} disabled className={inputClass} /></Field>
          <Field label="Email"><SmoothInput type="email" autoComplete="email" defaultValue={profile?.email || ""} className={inputClass} /></Field>
          <Field label="Phone"><SmoothInput type="tel" autoComplete="tel" defaultValue={profile?.phone || ""} className={inputClass} /></Field>
        </div>
        <Field label="Role"><SmoothInput type="text" defaultValue={profile?.role || "Admin"} disabled className={inputClass} /></Field>
      </div>
      <div className={footerClass}><button type="button" className={primaryBtn}>Save changes</button></div>
    </div>
  );
}

const defaultPrefs = { allowApp: false, allowEmail: false, allowWhatsApp: false, allowMarketing: false, quietHoursStart: "22:00", quietHoursEnd: "07:00" };

function NotificationSettings() {
  const [prefs, setPrefs] = useState<any>(defaultPrefs);
  const [loading, setLoading] = useState(true);
  const [savingQuiet, setSavingQuiet] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res: any = await notificationApi.getPreferences();
        // Merge with defaults so a partial response doesn't leave the time inputs undefined.
        setPrefs({ ...defaultPrefs, ...(res.data?.preferences || {}) });
      } catch (err) {
        console.error("Failed to fetch preferences", err);
        toast.error("We couldn't load your notification preferences.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const togglePref = async (key: string) => {
    const previous = prefs;
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try {
      await notificationApi.updatePreferences({ [key]: updated[key] });
    } catch (err) {
      console.error("Failed to update preferences", err);
      setPrefs(previous);
      toast.error("We couldn't save that change. Please try again.");
    }
  };

  const saveQuietHours = async () => {
    setSavingQuiet(true);
    try {
      await notificationApi.updatePreferences({ quietHoursStart: prefs.quietHoursStart, quietHoursEnd: prefs.quietHoursEnd });
      toast.success("Quiet hours updated.");
    } catch (err: any) {
      toast.error(err?.message || "We couldn't update quiet hours. Please try again.");
    } finally {
      setSavingQuiet(false);
    }
  };

  if (loading) return <ContentSkeleton />;

  const channels = [
    { label: "In-app notifications", id: "allowApp", description: "Real-time alerts in the bell icon" },
    { label: "Email notifications", id: "allowEmail", description: "Important updates sent to your inbox" },
    { label: "WhatsApp alerts", id: "allowWhatsApp", description: "Mobile notifications through WhatsApp" },
    { label: "Marketing and news", id: "allowMarketing", description: "Updates on new offers and universities" },
  ];

  return (
    <div>
      <SectionHeader title="Notifications" description="Choose how and when you hear from us." />

      <h3 className="text-base font-semibold">Web push</h3>
      <div className="mt-3"><PushNotificationToggle /></div>

      <h3 className="mt-8 text-base font-semibold">Channels</h3>
      <ul className="mt-3 space-y-3">
        {channels.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-4 rounded-2xl bg-[var(--paper)] p-4">
            <div>
              <p id={`label-${item.id}`} className="text-sm font-semibold">{item.label}</p>
              <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{item.description}</p>
            </div>
            <Switch checked={!!prefs[item.id]} onChange={() => togglePref(item.id)} labelledBy={`label-${item.id}`} />
          </li>
        ))}
      </ul>

      <div className={footerClass}>
        <h3 className="text-base font-semibold">Quiet hours</h3>
        <p className="mt-1 text-sm text-[var(--ink-soft)]">We won't send alerts during this window.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Start time"><SmoothInput type="time" value={prefs.quietHoursStart} onChange={(e: any) => setPrefs({ ...prefs, quietHoursStart: e.target.value })} className={inputClass} /></Field>
          <Field label="End time"><SmoothInput type="time" value={prefs.quietHoursEnd} onChange={(e: any) => setPrefs({ ...prefs, quietHoursEnd: e.target.value })} className={inputClass} /></Field>
        </div>
        <button type="button" onClick={saveQuietHours} disabled={savingQuiet} className={`${primaryBtn} mt-5`}>
          {savingQuiet && <Loader2 className="h-4 w-4 animate-spin" />}
          Save quiet hours
        </button>
      </div>
    </div>
  );
}

type WorkspaceIntegrations = {
  email: { configured: boolean; user: string; authType?: string | null; host?: string; port?: string | number; hasPassword: boolean; hasGoogleAuth?: boolean; googleOAuthAvailable?: boolean };
  whatsapp: { configured: boolean; phoneNumberId: string; hasAccessToken: boolean; hasVerifyToken: boolean; businessAccountId?: string; displayPhoneNumber?: string; connectionType?: string | null; metaOAuthAvailable?: boolean; metaDemoAvailable?: boolean; demoConnected?: boolean; demoDisplayPhoneNumber?: string };
};

const emptyWorkspaceIntegrations: WorkspaceIntegrations = {
  email: { configured: false, user: "", authType: null, hasPassword: false, hasGoogleAuth: false, googleOAuthAvailable: false },
  whatsapp: { configured: false, phoneNumberId: "", hasAccessToken: false, hasVerifyToken: false, metaOAuthAvailable: false },
};

async function loadFacebookSdk() {
  if ((window as any).FB) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-facebook-sdk="true"]');
    const timeout = window.setTimeout(() => reject(new Error("Meta signup took too long to load.")), 15000);
    const ready = () => { window.clearTimeout(timeout); resolve(); };
    if (existing) {
      existing.addEventListener("load", ready, { once: true });
      if ((window as any).FB) ready();
      return;
    }
    const script = document.createElement("script");
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;
    script.dataset.facebookSdk = "true";
    script.onload = ready;
    script.onerror = () => { window.clearTimeout(timeout); reject(new Error("Could not load Meta signup. Check your connection and try again.")); };
    document.head.appendChild(script);
  });
}

const whatsappTemplateExamples = [
  {
    name: "gx_application_update",
    label: "Application status update",
    category: "UTILITY",
    body: "Hi {{1}}, your application moved to {{2}}. Reply to us if you need help.",
    variables: "{{1}} = student name · {{2}} = application stage",
    sample: "{{1}}: Asha · {{2}}: Document review",
  },
  {
    name: "gx_missing_docs",
    label: "Missing documents",
    category: "UTILITY",
    header: "{{1}}",
    headerExample: "Action Required",
    body: "Hi {{1}}, please upload the missing documents for the {{2}} stage.",
    variables: "{{1}} = student name · {{2}} = application stage",
    sample: "{{1}}: Asha · {{2}}: Application",
  },
  {
    name: "gx_payment_reminder",
    label: "Payment reminder",
    category: "UTILITY",
    body: "Your payment of ₹{{1}} is pending. Please contact your consultancy if you need help.",
    variables: "{{1}} = payment amount",
    sample: "{{1}}: 25000",
  },
  {
    name: "gx_lead_assigned",
    label: "Lead assigned to staff",
    category: "UTILITY",
    body: "A new lead, {{1}}, has been assigned to you. Please review the CRM.",
    variables: "{{1}} = lead name",
    sample: "{{1}}: Arjun Kumar",
  },
];

function ConnectionCard({
  icon: Icon,
  iconClass,
  title,
  description,
  configured,
  children,
}: {
  icon: typeof Mail;
  iconClass: string;
  title: string;
  description: string;
  configured: boolean;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-[var(--line)] bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${iconClass}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="gx-display text-xl font-medium">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{description}</p>
          </div>
        </div>
        <span
          className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
            configured ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[var(--paper)] text-[var(--ink-soft)]"
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${configured ? "bg-[var(--teal)]" : "bg-slate-400"}`} aria-hidden="true" />
          {configured ? "Connected" : "Not connected"}
        </span>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

const templateSteps = [
  "Open WhatsApp Manager and select the WhatsApp Business Account connected above.",
  "Go to Message templates, then Create template. Choose Utility and English (US).",
  "Paste the exact name and body below. Add sample values for each {{number}} when Meta asks.",
  "Submit for review. Only approved templates can deliver notifications.",
];

function WhatsAppTemplateGuide() {
  const [copied, setCopied] = useState("");

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(""), 1600);
    } catch {
      toast.error("Could not copy. Select the text and copy it instead.");
    }
  };

  return (
    <details className="group rounded-3xl border border-[var(--line)] bg-white">
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-3xl p-5 sm:p-6 [&::-webkit-details-marker]:hidden">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[var(--paper)] text-[var(--ink)]">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="gx-display block text-xl font-medium">Message templates setup</span>
          <span className="mt-1 block text-sm text-[var(--ink-soft)]">
            Approve the four CRM templates in Meta before WhatsApp alerts can send.
          </span>
        </span>
        <span className="hidden rounded-full bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-soft)] sm:inline">
          {whatsappTemplateExamples.length} templates
        </span>
        <ChevronDown
          className="h-5 w-5 shrink-0 text-[var(--ink-soft)] transition-transform duration-200 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="space-y-8 border-t border-[var(--line)] p-5 sm:p-6">
        <div>
          <ol className="space-y-3">
            {templateSteps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-[var(--ink-soft)]">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-xs font-semibold text-white">
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          <a
            href="https://business.facebook.com/wa/manage/message-templates/"
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--teal)] underline-offset-4 hover:underline"
          >
            Open WhatsApp Manager
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>

        <div>
          <h4 className="font-semibold">Templates to create</h4>
          <ul className="mt-3 divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)]">
            {whatsappTemplateExamples.map((template) => (
              <li key={template.name} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{template.label}</p>
                    <p className="mt-0.5 break-all font-mono text-xs text-[var(--ink-soft)]">{template.name}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--paper)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink-soft)]">
                    Utility · English (US)
                  </span>
                </div>

                {template.header && (
                  <p className="mt-3 text-xs text-[var(--ink-soft)]">
                    Header: <span className="font-mono">{template.header}</span> · example “{template.headerExample}”
                  </p>
                )}

                <p className="mt-3 rounded-xl bg-[var(--paper)] p-3 text-sm leading-6">{template.body}</p>

                <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-[var(--ink-soft)]">
                    {template.variables}
                    <span className="block">Examples: {template.sample}</span>
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => void copy(`${template.name}-name`, template.name)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-semibold transition hover:border-[var(--ink)]/40"
                    >
                      {copied === `${template.name}-name` ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--teal)]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copied === `${template.name}-name` ? "Copied" : "Copy name"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copy(`${template.name}-body`, template.body)}
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-semibold transition hover:border-[var(--ink)]/40"
                    >
                      {copied === `${template.name}-body` ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[var(--teal)]" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {copied === `${template.name}-body` ? "Copied" : "Copy body"}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <details className="group rounded-2xl bg-[var(--paper)] p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
            Watch a short walkthrough
            <ChevronDown className="h-4 w-4 text-[var(--ink-soft)] transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-4 aspect-video overflow-hidden rounded-xl bg-slate-950">
            <iframe
              className="h-full w-full"
              src="https://www.youtube-nocookie.com/embed/fSPbzO7tIoQ"
              title="Meta Developers: WhatsApp message templates walkthrough"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          </div>
        </details>

        <div className="rounded-2xl border border-[var(--line)] p-5">
          <h4 className="font-semibold">Before you send</h4>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--ink-soft)]">
            <li>Keep names, language, and variable order exactly as shown. CRM events send in English (US).</li>
            <li>Only message people who have agreed to receive WhatsApp updates.</li>
            <li>The CRM does not create or edit templates in Meta for you.</li>
          </ul>
          <a
            href="https://developers.facebook.com/docs/whatsapp/business-management-api/guides/"
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[var(--teal)] underline-offset-4 hover:underline"
          >
            Meta template documentation
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </details>
  );
}

function WorkspaceIntegrationsSettings() {
  const [integrations, setIntegrations] = useState(emptyWorkspaceIntegrations);
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = async () => {
    const response: any = await adminApi.workspaceIntegrations.get();
    const next = response.data?.integrations || emptyWorkspaceIntegrations;
    setIntegrations(next);
  };

  useEffect(() => {
    refresh()
      .catch((error: any) => toast.error(error?.message || "Could not load workspace integrations."))
      .finally(() => setLoading(false));
  }, []);

  const connectMeta = async () => {
    if (!integrations.whatsapp.metaOAuthAvailable) { toast.error("Meta signup is not configured by the platform yet."); return; }
    setBusy("whatsapp-connect");
    try {
      const started: any = await adminApi.workspaceIntegrations.startMetaEmbeddedSignup();
      const { appId, configId, graphApiVersion, state } = started.data?.data || started.data || {};
      if (!appId || !configId || !state) throw new Error("Meta signup configuration is incomplete.");
      await loadFacebookSdk();
      const FB = (window as any).FB;
      FB.init({ appId, autoLogAppEvents: true, xfbml: false, version: graphApiVersion || "v27.0" });
      const completed = await new Promise<{ code: string; signup: any }>((resolve, reject) => {
        let code = "";
        let signup: any = null;
        let settled = false;
        const onMessage = (event: MessageEvent) => {
          let host = "";
          try { host = new URL(event.origin).hostname; } catch { return; }
          if (!/(^|\.)facebook\.com$/i.test(host)) return;
          let payload: any = event.data;
          if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch { return; } }
          if (payload?.type !== "WA_EMBEDDED_SIGNUP") return;
          if (["CANCEL", "ERROR"].includes(payload.event)) {
            settled = true; window.removeEventListener("message", onMessage); window.clearTimeout(timer);
            reject(new Error(payload.data?.error_message || "Meta signup was cancelled.")); return;
          }
          if (["FINISH", "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING"].includes(payload.event)) {
            signup = { ...payload.data, flow_event: payload.event }; finish();
          }
        };
        const finish = () => {
          if (settled || !code || !signup?.phone_number_id || !signup?.waba_id) return;
          settled = true; window.removeEventListener("message", onMessage); window.clearTimeout(timer);
          resolve({ code, signup });
        };
        const timer = window.setTimeout(() => {
          if (!settled) { settled = true; window.removeEventListener("message", onMessage); reject(new Error("Meta signup timed out. Please try again.")); }
        }, 180000);
        window.addEventListener("message", onMessage);
        FB.login((response: any) => {
          if (response?.authResponse?.code) { code = response.authResponse.code; finish(); }
          else if (!settled) { settled = true; window.removeEventListener("message", onMessage); window.clearTimeout(timer); reject(new Error("Meta authorization was not completed.")); }
        }, { config_id: configId, response_type: "code", override_default_response_type: true, extras: { setup: {} } });
      });
      let signupPin = pin;
      if (completed.signup.flow_event === "FINISH" && !/^\d{6}$/.test(signupPin)) {
        const enteredPin = window.prompt("Enter the six-digit WhatsApp two-step verification PIN to finish connecting this number.");
        if (!enteredPin) throw new Error("Meta authorization completed. Start again after you have the WhatsApp two-step verification PIN.");
        signupPin = enteredPin.replace(/\D/g, "").slice(0, 6);
        if (!/^\d{6}$/.test(signupPin)) throw new Error("The WhatsApp PIN must contain six digits. Start the Meta connection again.");
      }
      const result: any = await adminApi.workspaceIntegrations.finishMetaEmbeddedSignup({
        code: completed.code, state, wabaId: completed.signup.waba_id, phoneNumberId: completed.signup.phone_number_id,
        businessId: completed.signup.business_id, flowEvent: completed.signup.flow_event, pin: signupPin,
      });
      await refresh();
      setPin("");
      toast.success(result.message || "Meta WhatsApp account connected.");
    } catch (error: any) {
      toast.error(error?.message || "Could not connect your Meta business account.");
    } finally { setBusy(null); }
  };

  const simulateMeta = async () => {
    setBusy("whatsapp-demo");
    try {
      const result: any = await adminApi.workspaceIntegrations.simulateMetaSignup();
      setIntegrations(result.data?.integrations || integrations);
      toast.success(result.message || "Demo Meta signup complete.");
    } catch (error: any) {
      toast.error(error?.message || "Could not simulate Meta signup.");
    } finally { setBusy(null); }
  };

  const connectGoogle = async () => {
    setBusy("email-connect");
    try {
      const response: any = await adminApi.workspaceIntegrations.startGoogleOAuth();
      const authorizationUrl = response.data?.authorizationUrl;
      if (!authorizationUrl) throw new Error("Google did not return an authorization link.");
      window.location.assign(authorizationUrl);
    } catch (error: any) {
      toast.error(error?.message || "Could not start Google email connection.");
      setBusy(null);
    }
  };

  const test = async (provider: "email" | "whatsapp") => {
    setBusy(`${provider}-test`);
    try {
      const result: any = await adminApi.workspaceIntegrations.test(provider);
      toast.success(result.message || "Connection verified.");
    } catch (error: any) {
      toast.error(error?.message || `Could not connect to ${provider}.`);
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async (provider: "email" | "whatsapp") => {
    setBusy(`${provider}-remove`);
    try {
      const result: any = await adminApi.workspaceIntegrations.remove(provider);
      setIntegrations(result.data?.integrations || emptyWorkspaceIntegrations);
      if (provider === "whatsapp") setPin("");
      toast.success(`${provider === "email" ? "Email" : "WhatsApp"} disconnected.`);
    } catch (error: any) {
      toast.error(error?.message || `Could not disconnect ${provider}.`);
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <ContentSkeleton />;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Messaging integrations"
        description="Connect your consultancy's own email and WhatsApp accounts. Credentials are encrypted and used only for this workspace's notifications."
      />

      {/* Email comes first so it is never hidden below the template guide. */}
      <ConnectionCard
        icon={Mail}
        iconClass="bg-sky-50 text-sky-700"
        title="Email with Google"
        description="Send CRM notifications from the consultancy's Gmail or Google Workspace account."
        configured={integrations.email.configured}
      >
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          Google gives the CRM permission to send email for you. Your Google password is never shared, and the CRM does not read your inbox.
        </p>

        {integrations.email.configured && (
          <p className="mt-4 rounded-xl bg-[var(--paper)] px-4 py-3 text-sm">
            Sender: <span className="font-semibold">{integrations.email.user}</span>
            <span className="text-[var(--ink-soft)]">
              {integrations.email.authType === "google_oauth" ? " · Google" : " · SMTP"}
            </span>
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void connectGoogle()} disabled={!!busy} className={primaryBtn}>
            {busy === "email-connect" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {integrations.email.hasGoogleAuth ? "Reconnect Google" : "Connect Google"}
          </button>
          <button
            type="button"
            onClick={() => void test("email")}
            disabled={!!busy || !integrations.email.configured}
            className={outlineBtn}
          >
            {busy === "email-test" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Test email
          </button>
          {integrations.email.configured && (
            <button
              type="button"
              onClick={() => void disconnect("email")}
              disabled={!!busy}
              className="min-h-10 rounded-full px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50"
            >
              Disconnect
            </button>
          )}
        </div>

        {!integrations.email.googleOAuthAvailable && (
          <p className="mt-4 text-xs leading-5 text-[var(--ink-soft)]">
            Google sign-in isn't enabled on the platform yet. Contact platform support to turn it on.
          </p>
        )}
      </ConnectionCard>

      <ConnectionCard
        icon={MessageCircle}
        iconClass="bg-emerald-50 text-emerald-700"
        title="WhatsApp Cloud API"
        description="Authorize your Meta Business account and select its WhatsApp sender."
        configured={integrations.whatsapp.configured}
      >
        {integrations.whatsapp.configured && (
          <p className="mb-4 rounded-xl bg-[var(--paper)] px-4 py-3 text-sm">
            Connected sender: <span className="font-semibold">{integrations.whatsapp.displayPhoneNumber || integrations.whatsapp.phoneNumberId}</span>
            <span className="text-[var(--ink-soft)]"> · {integrations.whatsapp.connectionType === "meta_embedded_signup" ? "Meta Business authorization" : "Existing connection"}</span>
          </p>
        )}
        {integrations.whatsapp.demoConnected && (
          <p className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Demo only: <strong>{integrations.whatsapp.demoDisplayPhoneNumber}</strong> · OAuth preview connected. Messaging remains disabled.
          </p>
        )}
        <p className="text-sm leading-6 text-[var(--ink-soft)]">Continue with Meta to authorize your business account. The CRM securely handles the connection; no access token is shown or pasted here.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void connectMeta()} disabled={!!busy} className={primaryBtn}>
            {busy === "whatsapp-connect" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {integrations.whatsapp.configured ? "Reconnect Meta Business" : "Connect Meta Business"}
          </button>
          <button type="button" onClick={() => void test("whatsapp")} disabled={!!busy || !integrations.whatsapp.configured} className={outlineBtn}>
            {busy === "whatsapp-test" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}Test connection
          </button>
          {(integrations.whatsapp.configured || integrations.whatsapp.demoConnected) && <button type="button" onClick={() => void disconnect("whatsapp")} disabled={!!busy} className="min-h-10 rounded-full px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50">Disconnect</button>}
        </div>
        {integrations.whatsapp.metaDemoAvailable && <button type="button" onClick={() => void simulateMeta()} disabled={!!busy} className="mt-3 min-h-10 rounded-xl border border-amber-300 px-4 text-sm font-semibold text-amber-900 transition hover:bg-amber-50">{busy === "whatsapp-demo" && <Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />}Simulate Meta signup (development)</button>}
        <p className="mt-3 text-xs leading-5 text-[var(--ink-soft)]">If Meta’s standard setup asks to register your number, we’ll ask for its WhatsApp two-step verification PIN at that step. It is used once and never saved.</p>
        {!integrations.whatsapp.metaOAuthAvailable && !integrations.whatsapp.metaDemoAvailable && <p className="mt-4 text-xs leading-5 text-[var(--ink-soft)]">Meta authorization needs the platform Meta App ID, App Secret, and Embedded Signup configuration ID. Contact platform support to enable it.</p>}
      </ConnectionCard>

      {/* Guide is collapsed by default and sits last, so it never blocks the connection cards. */}
      <WhatsAppTemplateGuide />
    </div>
  );
}

function SecuritySettings() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess(false);

    if (!oldPassword || !newPassword || !confirmPassword) {
      setError("Fill in all three password fields.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Your new passwords don't match.");
      return;
    }

    setLoading(true);
    try {
      const role = localStorage.getItem("userRole");
      if (role === "AGENT_MANAGER") await amApi.auth.changePassword({ oldPassword, newPassword });
      else await authApi.changePassword({ oldPassword, newPassword });

      setSuccess(true);
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "We couldn't update your password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleUpdatePassword}>
      <SectionHeader title="Security" description="Change your password to keep your account safe." />
      {success && <Notice tone="success">Your password has been updated.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="max-w-md space-y-4">
        <Field label="Current password"><SmoothInput type="password" autoComplete="current-password" value={oldPassword} onChange={(e: any) => setOldPassword(e.target.value)} className={inputClass} /></Field>
        <Field label="New password"><SmoothInput type="password" autoComplete="new-password" value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className={inputClass} /></Field>
        <Field label="Confirm new password"><SmoothInput type="password" autoComplete="new-password" value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className={inputClass} /></Field>
      </div>

      <div className={footerClass}>
        <button type="submit" disabled={loading} className={primaryBtn}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? "Updating…" : "Update password"}
        </button>
      </div>
    </form>
  );
}

function PreferencesSettings() {
  const select = (options: string[]) => (
    <select className={inputClass}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  return (
    <div>
      <SectionHeader title="Preferences" />
      <div className="max-w-md space-y-4">
        <Field label="Language">{select(["English", "Spanish", "French", "German"])}</Field>
        <Field label="Timezone">{select(["UTC-5 (Eastern Time)", "UTC-8 (Pacific Time)", "UTC+0 (GMT)", "UTC+1 (Central European Time)"])}</Field>
        <Field label="Date format">{select(["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"])}</Field>
      </div>
      <div className={footerClass}><button type="button" className={primaryBtn}>Save preferences</button></div>
    </div>
  );
}

type WorkspacePlan = { name: string; price: number | null; currency: string; interval: string; features: string[] };
// Workspace plan prices in the catalog are stored as the amount charged at checkout.
// The public list price is the same 82% display conversion used on the landing page.
const getWorkspaceListPrice = (checkoutPrice: number) => Math.round(checkoutPrice * 0.82);
type SubscriptionPayment = { _id: string; plan: string; amount: number; currency: string; status: string; razorpayOrderId: string; razorpayPaymentId?: string; invoiceNumber?: string; paidAt?: string; createdAt: string };
const displayWorkspacePlanName = (name?: string | null) => name === "Professional" ? "Growth" : name === "Enterprise" ? "Custom Plan" : name || "Workspace plan";

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function BillingSettings({ subscription, loading }: { subscription: SubscriptionInfo; loading: boolean }) {
  const [now, setNow] = useState(Date.now());
  const [currentSubscription, setCurrentSubscription] = useState(subscription);
  const [plans, setPlans] = useState<WorkspacePlan[]>([]);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [gstin, setGstin] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [gstinBusy, setGstinBusy] = useState(false);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [checkoutPlan, setCheckoutPlan] = useState<string | null>(null);
  const [invoiceLoading, setInvoiceLoading] = useState<string | null>(null);
  const [billingError, setBillingError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const refreshOverview = async () => {
    const response: any = await workspaceSubscriptionApi.getOverview();
    const data = response.data || response;
    setCurrentSubscription(data.subscription || null);
    setGstin(data.subscription?.gstin || "");
    setBillingAddress(data.subscription?.billingAddress || "");
    setPlans(data.plans || []);
    setPayments(data.payments || []);
  };

  useEffect(() => {
    if (subscription) setCurrentSubscription(subscription);
  }, [subscription]);

  useEffect(() => {
    refreshOverview()
      .catch((error: any) => setBillingError(error.message || "Unable to load subscription details."))
      .finally(() => setOverviewLoading(false));
  }, []);

  const expired = isSubscriptionExpired(currentSubscription?.expiresAt, now);
  const remaining = formatSubscriptionRemaining(currentSubscription?.expiresAt, now);
  const expiryDate = currentSubscription?.expiresAt
    ? new Date(currentSubscription.expiresAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "No expiry date recorded";

  const startCheckout = async (plan: WorkspacePlan) => {
    setCheckoutPlan(plan.name);
    setBillingError("");
    try {
      if (!billingAddress.trim()) throw new Error("Add your registered billing address before continuing to payment.");
      const billingResponse: any = await workspaceSubscriptionApi.saveGstin(gstin, billingAddress);
      const billingData = billingResponse.data || billingResponse;
      setCurrentSubscription((current: any) => current ? {
        ...current,
        gstin: billingData.gstin || "",
        billingAddress: billingData.billingAddress || billingAddress,
        gstinVerificationStatus: billingData.registrationStatus || "",
        gstinVerifiedAt: billingData.verifiedAt || null,
        gstinLegalName: billingData.legalName || "",
        gstinInvoiceName: billingData.invoiceName || "",
      } : current);
      const response: any = await workspaceSubscriptionApi.createOrder(plan.name);
      const order = response.data || response;
      if (!order.razorpayKeyId || !order.orderId) throw new Error("Online billing is not configured yet. Please contact support.");
      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error("Razorpay checkout could not load. Check your connection and try again.");

      const checkout = new (window as any).Razorpay({
        key: order.razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "SOZO CRM",
        description: `${plan.name} workspace subscription · monthly`,
        order_id: order.orderId,
        prefill: order.prefill || {},
        notes: { plan: plan.name },
        ...(String(order.razorpayKeyId).startsWith("rzp_test_") ? {
          config: { display: { hide: [{ method: "upi" }], preferences: { show_default_blocks: true } } },
        } : {}),
        theme: { color: "#0F766E" },
        handler: async (paymentResponse: any) => {
          try {
            const verification: any = await workspaceSubscriptionApi.verifyPayment({
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            });
            const verifiedData = verification.data || verification;
            setCurrentSubscription(verifiedData.subscription || null);
            window.dispatchEvent(new CustomEvent("workspace-subscription-updated", { detail: verifiedData.subscription || null }));
            await refreshOverview();
            toast.success(`${plan.name} subscription is active.`);
          } catch (error: any) {
            setBillingError(error.message || "Payment was received but subscription activation could not be confirmed. Contact support with your payment ID.");
            toast.error("We couldn't confirm the subscription yet.");
          } finally {
            setCheckoutPlan(null);
          }
        },
        modal: { ondismiss: () => setCheckoutPlan(null) },
      });
      checkout.on("payment.failed", (failure: any) => {
        setBillingError(failure?.error?.description || "The payment did not go through. Try again or use another payment method.");
        void workspaceSubscriptionApi.recordFailure(order.orderId, {
          paymentId: failure?.error?.metadata?.payment_id || failure?.error?.payment_id,
          code: failure?.error?.code,
          description: failure?.error?.description,
          reason: failure?.error?.reason,
          source: failure?.error?.source,
          step: failure?.error?.step,
        }).catch((recordError: any) => console.warn("Could not record subscription payment failure:", recordError?.message));
        setCheckoutPlan(null);
      });
      checkout.open();
    } catch (error: any) {
      setBillingError(error.message || "Unable to start checkout. Please try again.");
      setCheckoutPlan(null);
    }
  };

  const downloadInvoice = async (payment: SubscriptionPayment) => {
    setInvoiceLoading(payment._id);
    try {
      const blob = await workspaceSubscriptionApi.getInvoice(payment._id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${payment.invoiceNumber || `subscription-invoice-${payment._id}`}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error: any) {
      toast.error(error?.message || "Could not download this invoice.");
    } finally { setInvoiceLoading(null); }
  };

  const saveGstin = async () => {
    setGstinBusy(true);
    try {
      const response: any = await workspaceSubscriptionApi.saveGstin(gstin, billingAddress);
      const data = response.data || response;
      setGstin(data.gstin || "");
      setBillingAddress(data.billingAddress || billingAddress);
      setCurrentSubscription((current: any) => current ? {
        ...current,
        gstin: data.gstin || "",
        billingAddress: data.billingAddress || billingAddress,
        gstinVerificationStatus: data.registrationStatus || "",
        gstinVerifiedAt: data.verifiedAt || null,
        gstinLegalName: data.legalName || "",
        gstinInvoiceName: data.invoiceName || "",
      } : current);
      toast.success(data.message || (data.gstin ? "GSTIN verified and saved." : "Billing address saved."));
    } catch (error: any) {
      toast.error(error?.message || "Could not validate this GSTIN.");
    } finally { setGstinBusy(false); }
  };

  const clearGstin = async () => {
    setGstinBusy(true);
    try {
      await workspaceSubscriptionApi.saveGstin("", billingAddress);
      setGstin("");
      setCurrentSubscription((current: any) => current ? { ...current, gstin: "", gstinVerificationStatus: "", gstinVerifiedAt: null, gstinLegalName: "", gstinInvoiceName: "" } : current);
      toast.success("GSTIN removed from future invoices.");
    } catch (error: any) {
      toast.error(error?.message || "Could not remove the GSTIN.");
    } finally { setGstinBusy(false); }
  };

  const formatMoney = (amountInPaise: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amountInPaise / 100);

  return (
    <div>
      <SectionHeader title="Subscription" description="Choose a workspace plan, pay securely, and track your renewal date." />
      {(loading || overviewLoading) ? <ContentSkeleton /> : !currentSubscription ? (
        <p className="rounded-2xl bg-[var(--paper)] p-5 text-sm text-[var(--ink-soft)]">Subscription details are unavailable for this workspace.</p>
      ) : (
        <>
          <div className="overflow-hidden rounded-3xl border border-[var(--line)]">
            <div className="flex flex-col gap-5 bg-[var(--paper)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--teal)]">Current plan</p>
                <h3 className="gx-display mt-1 text-3xl font-medium">{displayWorkspacePlanName(currentSubscription.plan)}</h3>
                {currentSubscription.workspaceName && <p className="mt-1 text-sm text-[var(--ink-soft)]">{currentSubscription.workspaceName}</p>}
              </div>
              <span className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold ${expired ? "bg-rose-100 text-rose-700" : "bg-[var(--teal-tint)] text-[var(--teal)]"}`}>
                {expired ? "Expired" : currentSubscription.status === "active" ? "Active" : currentSubscription.status || "Active"}
              </span>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
              <div className="rounded-2xl border border-[var(--line)] p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-soft)]"><Clock3 className="h-4 w-4" />Time remaining</p>
                <p className={`mt-2 text-xl font-bold tabular-nums ${expired ? "text-rose-700" : "text-[var(--ink)]"}`}>{remaining}</p>
              </div>
              <div className="rounded-2xl border border-[var(--line)] p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-soft)]"><CreditCard className="h-4 w-4" />Subscription ends</p>
                <p className="mt-2 text-base font-bold text-[var(--ink)]">{expiryDate}</p>
              </div>
              {currentSubscription.seatUsage && (
                <div className="rounded-2xl border border-[var(--line)] p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-[var(--ink-soft)]"><Users2 className="h-4 w-4" />Team seats</p>
                  <p className="mt-2 text-xl font-bold tabular-nums text-[var(--ink)]">{currentSubscription.seatUsage.used}{currentSubscription.seatUsage.limit === null ? " used · unlimited" : ` of ${currentSubscription.seatUsage.limit} used`}</p>
                  {currentSubscription.seatUsage.limit !== null && <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--paper)]"><div className={`h-full rounded-full ${currentSubscription.seatUsage.isAtLimit ? "bg-rose-500" : "bg-[var(--teal)]"}`} style={{ width: `${Math.min(100, (currentSubscription.seatUsage.used / Math.max(1, currentSubscription.seatUsage.limit)) * 100)}%` }} /></div>}
                </div>
              )}
            </div>
          </div>
          <div className="mt-7 rounded-2xl border border-[var(--line)] p-5 sm:p-6">
            <h3 className="font-semibold">GST details for invoices</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">Billing address is required for payment. GSTIN is optional; if you add one, it must be active and its registered legal or trade name must match this consultancy. GST remains charged either way.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <Field label="Billing address"><textarea value={billingAddress} onChange={(event) => setBillingAddress(event.target.value)} rows={3} maxLength={600} placeholder="Registered billing address" className={`${inputClass} min-h-24 py-3`} /></Field>
              <Field label="Consultancy GSTIN (optional)"><SmoothInput value={gstin} maxLength={15} onChange={(event: any) => setGstin(event.target.value.toUpperCase().replace(/\s/g, ""))} placeholder="15-character GSTIN" className={inputClass} /></Field>
              <button type="button" onClick={() => void saveGstin()} disabled={gstinBusy} className={primaryBtn}>{gstinBusy && <Loader2 className="h-4 w-4 animate-spin" />}{gstin.trim() ? "Verify GSTIN and save" : "Save billing details"}</button>
              {currentSubscription.gstin && <button type="button" onClick={() => void clearGstin()} disabled={gstinBusy} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50">Remove GSTIN</button>}
            </div>
            {gstin.trim() && <p className="mt-3 text-xs leading-5 text-[var(--ink-soft)]">GSTIN is checked with GSTIN API before saving and again before payment if the verification is older than 15 minutes.</p>}
            {currentSubscription.gstinVerificationStatus?.toLowerCase() === "active" && currentSubscription.gstin && <p className="mt-2 text-xs font-semibold text-emerald-700">GSTIN verified active · invoice name: {currentSubscription.gstinInvoiceName || currentSubscription.gstinLegalName || "matched consultancy name"}</p>}
            {!gstin.trim() && <p className="mt-2 text-xs text-[var(--ink-soft)]">Without a GSTIN, the invoice uses the consultancy name. You can remove a saved GSTIN at any time; GST remains part of the subscription amount.</p>}
          </div>
          {billingError && <p role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{billingError}</p>}

          <div className="mt-10">
            <h3 className="gx-display text-2xl font-medium">Choose a plan</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">Plan prices match the homepage. The amount charged at checkout includes GST. Payments are securely processed by Razorpay.</p>
            <p className="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-900"><strong>Test checkout:</strong> use Visa <span className="font-mono font-semibold">4111 1111 1111 1111</span>, any CVV, and any future expiry date. Use only with a Razorpay test key. Test QR codes cannot be paid by scanning them with a regular UPI app.</p>
            <div className="mt-5 grid gap-4 lg:grid-cols-3">
              {plans.map((plan) => {
                const isCurrent = currentSubscription.plan === plan.name && !expired;
                return (
                  <article key={plan.name} className={`flex flex-col rounded-2xl border p-5 ${isCurrent ? "border-[var(--teal)] bg-[var(--teal-tint)]/40" : "border-[var(--line)] bg-white"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-semibold">{displayWorkspacePlanName(plan.name)}</h4>
                      {isCurrent && <span className="rounded-full bg-[var(--teal-tint)] px-2.5 py-1 text-[11px] font-bold text-[var(--teal)]">Current plan</span>}
                    </div>
                    <p className="gx-display mt-4 text-3xl font-medium">{plan.price === null ? "Custom" : formatMoney(getWorkspaceListPrice(plan.price) * 100, plan.currency)}<span className="ml-1 font-sans text-sm font-normal text-[var(--ink-soft)]">{plan.price === null ? "" : "/ month"}</span></p>
                    {plan.price !== null && <p className="mt-1 text-xs text-[var(--ink-soft)]">GST not included · {formatMoney(plan.price * 100, plan.currency)} total at checkout, GST included</p>}
                    <ul className="mt-4 flex-1 space-y-2.5 text-sm text-[var(--ink-soft)]">{plan.features.map((feature) => <li key={feature} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal)]" />{feature}</li>)}</ul>
                    {plan.price === null ? <p className="mt-5 rounded-xl bg-[var(--paper)] px-3 py-2.5 text-center text-xs font-semibold text-[var(--ink-soft)]">Contact sales for a quote</p> : <button type="button" disabled={Boolean(checkoutPlan)} onClick={() => startCheckout(plan)} className={`${primaryBtn} mt-5 w-full`}>
                      {checkoutPlan === plan.name ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{checkoutPlan === plan.name ? "Opening secure checkout…" : isCurrent ? "Renew plan" : "Choose plan"}
                    </button>}
                  </article>
                );
              })}
            </div>
          </div>

          <div className="mt-10">
            <h3 className="gx-display text-2xl font-medium">Payment history</h3>
            {payments.length === 0 ? <p className="mt-4 rounded-2xl bg-[var(--paper)] p-5 text-sm text-[var(--ink-soft)]">No subscription payments have been recorded yet.</p> : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-[var(--line)]">
                <table className="w-full min-w-[700px]">
                  <thead className="bg-[var(--paper)]"><tr>{["Date", "Plan", "Amount", "Status", "Payment ID", "Invoice"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 text-left text-xs font-semibold text-[var(--ink-soft)]">{heading}</th>)}</tr></thead>
                  <tbody className="divide-y divide-[var(--line)]">{payments.map((payment) => <tr key={payment._id}>
                    <td className="px-4 py-3 text-sm">{new Date(payment.paidAt || payment.createdAt).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-sm">{payment.plan}</td>
                    <td className="px-4 py-3 text-sm font-semibold tabular-nums">{formatMoney(payment.amount, payment.currency)}</td>
                    <td className="px-4 py-3 text-sm capitalize">{payment.status}</td>
                    <td className="max-w-40 truncate px-4 py-3 font-mono text-xs text-[var(--ink-soft)]" title={payment.razorpayPaymentId || payment.razorpayOrderId}>{payment.razorpayPaymentId || payment.razorpayOrderId}</td>
                    <td className="px-4 py-3">{payment.status === "paid" ? <button type="button" onClick={() => void downloadInvoice(payment)} disabled={invoiceLoading === payment._id} className="inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--teal)] transition hover:bg-[var(--teal-tint)] disabled:opacity-50">{invoiceLoading === payment._id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}Download invoice</button> : <span className="text-xs text-[var(--ink-soft)]">Available after payment</span>}</td>
                  </tr>)}</tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function TeamSettings() {
  return (
    <div>
      <SectionHeader title="Team" description="Manage team members and their roles." />
      <p className="rounded-2xl bg-[var(--paper)] px-6 py-10 text-center text-sm text-[var(--ink-soft)]">Team management is coming soon.</p>
    </div>
  );
}

function BusinessSettings() {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountDetails, setAccountDetails] = useState("");
  const [mouFile, setMouFile] = useState<File | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);
    try {
      const formData = new FormData();
      formData.append("accountDetails", accountDetails);
      if (mouFile) formData.append("mouFile", mouFile);

      // TODO: no API call happens here yet (same as the original), so nothing is saved.
      // await adminApi.users.update(profileId, formData);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || "We couldn't update your business profile. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <SectionHeader title="Business profile" description="Update your business details and MoU document." />
      {success && <Notice tone="success">Your business profile has been updated.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="space-y-6">
        <Field label="Account details">
          <textarea
            rows={5}
            value={accountDetails}
            onChange={(e) => setAccountDetails(e.target.value)}
            placeholder="Enter your bank account details or business registration info"
            className={`${inputClass} resize-none`}
          />
        </Field>

        <div className="text-sm font-semibold">
          MoU document
          <label className="relative mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--paper)]/50 px-4 py-8 text-center transition hover:border-[var(--teal)] focus-within:border-[var(--teal)] focus-within:ring-4 focus-within:ring-[var(--teal)]/10">
            <input type="file" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(e) => setMouFile(e.target.files?.[0] || null)} />
            <Upload className="h-7 w-7 text-[var(--teal)]" />
            <p className="mt-2 text-sm font-medium">Choose a file or drop it here</p>
            <p className="mt-1 text-xs font-normal text-[var(--ink-soft)]">PDF, JPG, or PNG up to 10 MB</p>
            {mouFile && (
              <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-[var(--teal-tint)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">
                <FileText className="h-4 w-4" />
                {mouFile.name}
              </span>
            )}
          </label>
        </div>
      </div>

      <div className={footerClass}>
        <button type="submit" disabled={loading} className={primaryBtn}>
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading ? "Saving…" : "Save business profile"}
        </button>
      </div>
    </form>
  );
}

function OrganizationSettings() {
  const select = (options: string[]) => (
    <select className={inputClass}>
      {options.map((o) => <option key={o}>{o}</option>)}
    </select>
  );
  return (
    <div>
      <SectionHeader title="Organization" />
      <div className="max-w-md space-y-4">
        <Field label="Organization name"><SmoothInput type="text" defaultValue="EduCRM Global" className={inputClass} /></Field>
        <Field label="Industry">{select(["Education Consultancy", "Immigration Services", "Study Abroad"])}</Field>
        <Field label="Company size">{select(["1-10 employees", "11-50 employees", "51-200 employees", "200+ employees"])}</Field>
      </div>
      <div className={footerClass}><button type="button" className={primaryBtn}>Save changes</button></div>
    </div>
  );
}
