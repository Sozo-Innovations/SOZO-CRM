import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  CreditCard,
  Database,
  Download,
  FileClock,
  Gauge,
  Globe2,
  HardDrive,
  Headset,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Users,
  Upload,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Navigate } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { adminApi, authApi, type PlatformConsultancyListResponse, type PlatformDashboardResponse, type PlatformInvoiceItem, type PlatformInvoicesResponse, type PlatformSignupResponse, type SystemHealthResponse } from "../../lib/api";

const navigation: { group: string; items: { label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Command center",
    items: [{ label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    group: "Customers",
    items: [
      { label: "All consultancies", icon: Building2 },
      { label: "New signups", icon: Users },
      { label: "Trials", icon: Clock3 },
      { label: "Active customers", icon: CheckCircle2 },
      { label: "Inactive customers", icon: Activity },
      { label: "Suspended / churned", icon: AlertTriangle },
    ],
  },
  {
    group: "Business",
    items: [
      { label: "Subscriptions & plans", icon: CreditCard },
      { label: "Revenue & invoices", icon: BarChart3 },
      { label: "Failed payments & refunds", icon: AlertTriangle },
    ],
  },
  {
    group: "Integrations",
    items: [
      { label: "WhatsApp & messaging", icon: MessageSquare },
      { label: "Email, SMS & webhooks", icon: Globe2 },
      { label: "AI calling profiles", icon: Headset },
    ],
  },
  {
    group: "Platform operations",
    items: [
      { label: "Activity monitor", icon: Activity },
      { label: "Background jobs", icon: Zap },
      { label: "System health & errors", icon: Server },
      { label: "API logs", icon: FileClock },
    ],
  },
  {
    group: "Security & analytics",
    items: [
      { label: "Audit & login activity", icon: ShieldCheck },
      { label: "Sessions & suspicious activity", icon: LockKeyhole },
      { label: "Platform admins & permissions", icon: Users },
      { label: "SaaS, customer & usage analytics", icon: BarChart3 },
      { label: "CRM, revenue & growth analytics", icon: Gauge },
    ],
  },
  {
    group: "Support & settings",
    items: [
      { label: "Support & contact enquiries", icon: CircleHelp },
      { label: "Platform settings", icon: Settings2 },
      { label: "Feature flags & limits", icon: Zap },
    ],
  },
];

const kpis: { label: string; icon: LucideIcon }[] = [
  { label: "Total consultancies", icon: Building2 },
  { label: "Paying customers", icon: CheckCircle2 },
  { label: "Trials", icon: Clock3 },
  { label: "Total platform users", icon: Users },
  { label: "MRR · SaaS revenue", icon: CreditCard },
  { label: "ARR · SaaS revenue", icon: BarChart3 },
  { label: "Leads across platform", icon: Activity },
  { label: "Students across platform", icon: Globe2 },
];

const ownerStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-owner {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-owner .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-owner :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const gridVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: "easeOut" as const } },
};

function DataUnavailable({ className = "" }: { className?: string }) {
  return (
    <div className={`flex min-h-36 flex-col items-center justify-center px-6 py-8 text-center ${className}`}>
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-soft)]">
        <Database className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold">Platform data is not connected</p>
      <p className="mt-1 max-w-md text-xs leading-5 text-[var(--ink-soft)]">
        This view needs a dedicated platform-owner API. Tenant admin data is not used here.
      </p>
    </div>
  );
}

function PlatformAICallProfilesPage() {
  const [consultancies, setConsultancies] = useState<any[]>([]);
  const [consultancyId, setConsultancyId] = useState("");
  const [profiles, setProfiles] = useState<any[]>([]);
  const [form, setForm] = useState({ name: "", voiceName: "", campaignId: "", language: "English", scriptVariable: "call_script", leadNameVariable: "lead_name" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fieldClass = "mt-1.5 min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 text-sm outline-none focus:border-[var(--teal)]";

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [consultancyResponse, profileResponse]: any[] = await Promise.all([
        adminApi.consultancies.list({ page: 1, limit: 100 }),
        adminApi.platformAICallProfiles.list(consultancyId || undefined),
      ]);
      const rows = consultancyResponse.data || [];
      setConsultancies(rows);
      setConsultancyId((current) => current || rows[0]?.consultancyId || "");
      setProfiles(profileResponse.data || []);
    } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load AI calling profiles."); }
    finally { setLoading(false); }
  }, [consultancyId]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      await adminApi.platformAICallProfiles.create({ ...form, consultancyId });
      setNotice("Voice profile assigned to consultancy.");
      setForm({ name: "", voiceName: "", campaignId: "", language: "English", scriptVariable: "call_script", leadNameVariable: "lead_name" });
      await load();
    } catch (saveError) { setError(saveError instanceof Error ? saveError.message : "Could not save this profile."); }
    finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    setError("");
    try { await adminApi.platformAICallProfiles.remove(id); setProfiles((current) => current.filter((profile) => profile._id !== id)); setNotice("Voice profile removed."); }
    catch (removeError) { setError(removeError instanceof Error ? removeError.message : "Could not remove this profile."); }
  };

  return <div className="space-y-6">
    <Card><CardHeader title="SOZO AI calling profiles" subtitle="Assign approved voice and campaign profiles to each consultancy. Provider connection details remain private to the platform." />
      <div className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><strong>Usage billing setup:</strong> configure the signed call-result webhook on each assigned campaign at <code>https://YOUR_API_HOST/api/ai-calling/webhooks/call-result</code>, then save its signing secret as <code>AI_CALLING_WEBHOOK_SECRET</code> in the backend environment. Wallet usage is debited from the reported call duration.</div>
      {error && <p role="alert" className="mx-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mx-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {loading ? <p className="p-8 text-center text-sm text-[var(--ink-soft)]">Loading profiles…</p> : <div className="grid gap-6 p-5 lg:grid-cols-[0.85fr_1.15fr]">
        <form onSubmit={(event) => void submit(event)} className="space-y-4 rounded-2xl border border-[var(--line)] p-5">
          <h3 className="font-semibold">Assign a calling campaign</h3>
          <label className="block text-sm font-medium">Consultancy<select className={fieldClass} value={consultancyId} onChange={(event) => setConsultancyId(event.target.value)} required><option value="">Choose consultancy</option>{consultancies.map((item) => <option key={item.consultancyId} value={item.consultancyId}>{item.name}</option>)}</select></label>
          <label className="block text-sm font-medium">Profile name<input className={fieldClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={60} placeholder="English counsellor" /></label>
          <label className="block text-sm font-medium">Voice name<input className={fieldClass} value={form.voiceName} onChange={(event) => setForm({ ...form, voiceName: event.target.value })} required maxLength={100} placeholder="Voice displayed to users" /></label>
          <label className="block text-sm font-medium">Campaign reference<input className={fieldClass} value={form.campaignId} onChange={(event) => setForm({ ...form, campaignId: event.target.value })} required maxLength={180} /></label>
          <label className="block text-sm font-medium">Language<select className={fieldClass} value={form.language} onChange={(event) => setForm({ ...form, language: event.target.value })}>{["English", "Hindi", "Tamil", "Telugu", "Kannada", "Bengali", "Marathi", "Gujarati", "Malayalam", "Punjabi", "Odia", "Assamese"].map((language) => <option key={language}>{language}</option>)}</select></label>
          <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Script variable<input className={fieldClass} value={form.scriptVariable} onChange={(event) => setForm({ ...form, scriptVariable: event.target.value })} required /></label><label className="block text-sm font-medium">Lead name variable<input className={fieldClass} value={form.leadNameVariable} onChange={(event) => setForm({ ...form, leadNameVariable: event.target.value })} required /></label></div>
          <button disabled={saving || !consultancyId} className="min-h-11 w-full rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Assign voice profile"}</button>
        </form>
        <section className="rounded-2xl border border-[var(--line)] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Assigned profiles</h3><p className="mt-1 text-xs text-[var(--ink-soft)]">Profiles available to the selected consultancy</p></div><select aria-label="Filter consultancy profiles" className="min-h-10 rounded-lg border border-[var(--line)] bg-white px-3 text-sm" value={consultancyId} onChange={(event) => setConsultancyId(event.target.value)}>{consultancies.map((item) => <option key={item.consultancyId} value={item.consultancyId}>{item.name}</option>)}</select></div>
          <div className="mt-4 divide-y divide-[var(--line)]">{profiles.length ? profiles.map((profile) => <div key={profile._id} className="flex items-center justify-between gap-3 py-4"><div><p className="text-sm font-semibold">{profile.name}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{profile.voiceName} · {profile.language} · campaign {profile.campaignId}</p></div><button type="button" onClick={() => void remove(profile._id)} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50">Remove</button></div>) : <p className="py-8 text-center text-sm text-[var(--ink-soft)]">No profiles assigned yet.</p>}</div>
        </section>
      </div>}
    </Card>
  </div>;
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.article variants={cardVariants} className={`overflow-hidden rounded-2xl border border-[var(--line)] bg-white ${className}`}>
      {children}
    </motion.article>
  );
}

function CardHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] px-6 py-5">
      <div className="min-w-0">
        <h3 className="gx-display text-lg font-medium">{title}</h3>
        {subtitle && <p className="mt-1 text-sm text-[var(--ink-soft)]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

function SignupDirectory({
  title,
  subtitle,
  mode,
  response,
  loading,
  error,
  onRetry,
  onPageChange,
}: {
  title: string;
  subtitle: string;
  mode: "signups" | "trials" | "customers";
  response: PlatformSignupResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onPageChange: (page: number) => void;
}) {
  return (
    <Card>
      <CardHeader title={title} subtitle={response ? `${response.pagination.total.toLocaleString("en-IN")} workspaces · ${subtitle}` : subtitle} />
      {error ? (
        <div role="alert" className="p-8 text-center text-sm text-rose-700">
          <p>Could not load {title.toLowerCase()}. {error}</p>
          <button type="button" onClick={onRetry} className="mt-3 font-semibold underline">Try again</button>
        </div>
      ) : loading && !response ? (
        <div className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading {title.toLowerCase()}…</div>
      ) : response?.data.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]">
              <tr>
                {(mode === "signups"
                  ? ["Consultancy", "Workspace", "Plan", "Signed up", "Contact", "Users", "Status"]
                  : mode === "trials"
                    ? ["Consultancy", "Plan", "Started", "Due date", "Time left", "Users", "Status"]
                    : ["Consultancy", "Plan", "MRR", "Users", "Active users", "Last sign-in", "Status"]
                ).map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-5 py-3 font-semibold">{heading}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)]">
              {response.data.map((item) => (
                <tr key={item.consultancyId} className="align-top transition-colors hover:bg-[var(--paper)]/60">
                  <td className="px-5 py-4"><p className="font-semibold">{item.name}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{item.shortCode}</p></td>
                  {mode === "signups" && <td className="max-w-[220px] px-5 py-4"><a href={item.slugUrl} target="_blank" rel="noreferrer" className="break-all text-xs font-medium text-[var(--teal)] underline-offset-4 hover:underline">{item.slugUrl}</a></td>}
                  <td className="whitespace-nowrap px-5 py-4">{displayWorkspacePlanName(item.subscriptionPlan)}{item.requestedPlan && <p className="mt-1 text-xs font-medium text-[var(--teal)]">Custom plan request · {item.planRequestStatus || "pending"}</p>}</td>
                  {mode !== "customers" && <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{new Date(mode === "trials" ? item.subscriptionActivatedAt || item.createdAt : item.createdAt).toLocaleDateString()}</td>}
                  {mode === "trials" && <>
                    <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{item.subscriptionDueDate ? new Date(item.subscriptionDueDate).toLocaleDateString() : "No due date"}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{item.trialDaysRemaining === null || item.trialDaysRemaining === undefined ? "—" : item.trialDaysRemaining === 0 ? "Expired" : `${item.trialDaysRemaining} days`}</td>
                  </>}
                  {mode === "signups" && <td className="whitespace-nowrap px-5 py-4"><span>{item.contactNumber || "—"}</span>{item.adminEmail && <p className="mt-1 text-xs text-[var(--ink-soft)]">{item.adminEmail}</p>}</td>}
                  {mode === "customers" ? <>
                    <td className="whitespace-nowrap px-5 py-4 tabular-nums">{new Intl.NumberFormat("en-IN", { style: "currency", currency: item.currency || "INR", maximumFractionDigits: 0 }).format(item.mrr || 0)}</td>
                    <td className="px-5 py-4 tabular-nums">{item.totalUsers.toLocaleString("en-IN")}</td>
                    <td className="px-5 py-4 tabular-nums">{(item.activeUsers || 0).toLocaleString("en-IN")}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{item.lastActivityAt ? new Date(item.lastActivityAt).toLocaleDateString() : "No sign-in"}</td>
                  </> : <td className="px-5 py-4 tabular-nums">{item.totalUsers.toLocaleString("en-IN")}</td>}
                  <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${item.customerStatus === "Suspended" || item.customerStatus === "Churned" || item.status !== "active" ? "bg-rose-50 text-rose-700" : item.customerStatus === "Inactive" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>{mode === "trials" ? item.trialStatus || item.status : mode === "customers" ? item.customerStatus || item.status : item.status}</span>{mode === "customers" && item.risk && <p className="mt-1 text-xs text-[var(--ink-soft)]">{item.risk}</p>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{loading ? "Refreshing…" : mode === "trials" ? "No trial workspaces found." : mode === "customers" ? `No ${title.toLowerCase()} found.` : "No new signups in this period."}</p>
      )}
      {response && response.pagination.pages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-4">
          <p className="text-xs text-[var(--ink-soft)]">Page {response.pagination.page} of {response.pagination.pages} · {response.pagination.total.toLocaleString("en-IN")} workspaces</p>
          <div className="flex gap-2">
            <button type="button" disabled={response.pagination.page <= 1 || loading} onClick={() => onPageChange(response.pagination.page - 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs font-medium disabled:opacity-40">Previous</button>
            <button type="button" disabled={response.pagination.page >= response.pagination.pages || loading} onClick={() => onPageChange(response.pagination.page + 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs font-medium disabled:opacity-40">Next</button>
          </div>
        </div>
      )}
    </Card>
  );
}

type InvoiceBranding = { companyName: string; cinNumber: string; gstinNumber: string; address: string; logoDataUrl: string; signatureDataUrl: string };
const emptyInvoiceBranding: InvoiceBranding = { companyName: "SOZO CRM", cinNumber: "", gstinNumber: "", address: "", logoDataUrl: "", signatureDataUrl: "" };

async function imageFileToJpeg(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Choose an image under 5 MB.");
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read this image."));
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("This image could not be opened."));
    element.src = source;
  });
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Image conversion is unavailable in this browser.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const jpeg = canvas.toDataURL("image/jpeg", 0.82);
  if (jpeg.length > 850_000) throw new Error("This image is too large after compression. Choose a smaller image.");
  return jpeg;
}

function PlatformInvoiceBrandingSettings() {
  const [branding, setBranding] = useState<InvoiceBranding>(emptyInvoiceBranding);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    adminApi.platformInvoiceSettings.get().then((response: any) => setBranding({ ...emptyInvoiceBranding, ...(response.data?.settings || {}) }))
      .catch((loadError: any) => setError(loadError?.message || "Could not load invoice branding."))
      .finally(() => setLoading(false));
  }, []);
  const uploadImage = async (field: "logoDataUrl" | "signatureDataUrl", file?: File) => {
    if (!file) return;
    setError(""); setSuccess("");
    try { const dataUrl = await imageFileToJpeg(file); setBranding((current) => ({ ...current, [field]: dataUrl })); }
    catch (uploadError: any) { setError(uploadError?.message || "Could not load this image."); }
  };
  const save = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(""); setSuccess("");
    try {
      const response: any = await adminApi.platformInvoiceSettings.update(branding);
      setBranding({ ...emptyInvoiceBranding, ...(response.data?.settings || branding) });
      setSuccess("Invoice branding saved. New invoices will use these details.");
    } catch (saveError: any) { setError(saveError?.message || "Could not save invoice branding."); }
    finally { setSaving(false); }
  };
  if (loading) return <Card><p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading invoice settings…</p></Card>;
  return (
    <Card>
      <CardHeader title="Invoice branding" subtitle="These platform details appear on subscription invoices sent to consultancies." />
      <form onSubmit={(event) => void save(event)} className="space-y-6 p-5 sm:p-6">
        {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {success && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Invoice company name<input value={branding.companyName} onChange={(event) => setBranding({ ...branding, companyName: event.target.value })} className="mt-2 block w-full rounded-xl border border-[var(--line)] px-4 py-3 font-normal" /></label>
          <label className="text-sm font-semibold">CIN number<input value={branding.cinNumber} onChange={(event) => setBranding({ ...branding, cinNumber: event.target.value })} placeholder="Enter Sozo Innovations CIN" className="mt-2 block w-full rounded-xl border border-[var(--line)] px-4 py-3 font-normal" /></label>
          <label className="text-sm font-semibold">Issuer GSTIN<input value={branding.gstinNumber} maxLength={15} onChange={(event) => setBranding({ ...branding, gstinNumber: event.target.value.toUpperCase().replace(/\s/g, "") })} placeholder="Enter Sozo Innovations GSTIN" className="mt-2 block w-full rounded-xl border border-[var(--line)] px-4 py-3 font-normal" /></label>
        </div>
        <label className="block text-sm font-semibold">Company address<textarea rows={3} value={branding.address} onChange={(event) => setBranding({ ...branding, address: event.target.value })} placeholder="Registered business address" className="mt-2 block w-full rounded-xl border border-[var(--line)] px-4 py-3 font-normal" /></label>
        <div className="grid gap-5 sm:grid-cols-2">
          {([['logoDataUrl', 'Company logo'], ['signatureDataUrl', 'Authorized signature']] as const).map(([field, label]) => (
            <div key={field} className="rounded-2xl border border-[var(--line)] p-4">
              <p className="text-sm font-semibold">{label}</p>
              <div className="mt-3 flex min-h-24 items-center justify-center rounded-xl bg-[var(--paper)] p-3">{branding[field] ? <img src={branding[field]} alt={`${label} preview`} className="max-h-20 max-w-full object-contain" /> : <span className="text-xs text-[var(--ink-soft)]">No image uploaded</span>}</div>
              <div className="mt-3 flex items-center gap-3">
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] px-3 text-xs font-semibold"><Upload className="h-4 w-4" aria-hidden="true" />Upload JPEG/PNG<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(event) => void uploadImage(field, event.target.files?.[0])} /></label>
                {branding[field] && <button type="button" onClick={() => setBranding({ ...branding, [field]: "" })} className="text-xs font-semibold text-rose-700">Remove</button>}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><strong>Current invoice examples:</strong><ul className="mt-2 space-y-1"><li>₹9,999 plan price + ₹2,195 GST = ₹12,194 total paid (Starter)</li><li>₹19,999 plan price + ₹4,390 GST = ₹24,389 total paid (Growth)</li><li>₹24,999 plan price + ₹5,488 GST = ₹30,487 total paid (AI Telecaller)</li></ul><p className="mt-2">SOZO AI calling is billed separately at ₹8 per connected minute, plus GST; managed phone usage may add charges.</p></div>
        <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white disabled:opacity-60">{saving && <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />}Save invoice details</button>
      </form>
    </Card>
  );
}

type PlatformWorkspacePlan = { name: string; price: number | null; currency: string; interval: string; features: string[] };
type PlatformSubscriptionRow = {
  consultancyId: string; consultancy: string; slug: string; plan: string; planPrice: number | null; currency: string;
  status: string; activatedAt: string | null; dueAt: string | null; users: number;
  latestPaymentAmount: number | null; latestPaymentAt: string | null;
};

function PlatformSubscriptionsPlans() {
  const [plans, setPlans] = useState<PlatformWorkspacePlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<PlatformSubscriptionRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [savingPlan, setSavingPlan] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [planResponse, subscriptionResponse]: any[] = await Promise.all([
        adminApi.platformSubscriptions.listPlans(),
        adminApi.platformSubscriptions.list({ page, limit: 20, search }),
      ]);
      const nextPlans = planResponse.data || [];
      const subscriptionData = subscriptionResponse.data || [];
      setPlans(nextPlans);
      setDrafts((current) => ({ ...Object.fromEntries(nextPlans.map((plan: PlatformWorkspacePlan) => [plan.name, plan.price == null ? "" : String(plan.price)])), ...current }));
      setSubscriptions(subscriptionData);
      setPagination(subscriptionResponse.pagination || { page: 1, limit: 20, total: 0, pages: 0 });
    } catch (loadError: any) {
      setError(loadError?.message || "Could not load platform subscriptions and plans.");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, [page, search]);

  const savePlan = async (plan: PlatformWorkspacePlan) => {
    const rawPrice = drafts[plan.name]?.trim() ?? "";
    const price = rawPrice ? Number(rawPrice) : null;
    if (price !== null && (!Number.isFinite(price) || price <= 0 || Math.round(price * 100) !== price * 100)) {
      setError("Enter a positive monthly price with up to two decimal places."); return;
    }
    if (price === null && plan.name !== "Enterprise") { setError("Only Enterprise can use a custom quote without a listed price."); return; }
    setSavingPlan(plan.name); setError(""); setSuccess("");
    try {
      const response: any = await adminApi.platformSubscriptions.updatePlan(plan.name, price);
      const updated = response.data || response;
      setPlans((current) => current.map((item) => item.name === plan.name ? updated : item));
      setSubscriptions((current) => current.map((item) => item.plan === plan.name ? { ...item, planPrice: updated.price, currency: updated.currency } : item));
      setDrafts((current) => ({ ...current, [plan.name]: updated.price == null ? "" : String(updated.price) }));
      setSuccess(`${displayWorkspacePlanName(plan.name)} plan price saved. It applies to new subscription orders.`);
    } catch (saveError: any) {
      setError(saveError?.message || "Could not save this plan price.");
    } finally { setSavingPlan(null); }
  };

  const money = (amountRupees: number | null, currency = "INR") => amountRupees == null
    ? "Custom quote"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(amountRupees);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Workspace plan pricing" subtitle="Update monthly checkout totals for new consultancy subscription orders. The landing page displays the pre-GST price; existing paid invoices remain unchanged." />
        {error && <p role="alert" className="mx-5 mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
        {success && <p role="status" className="mx-5 mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p>}
        {loading && plans.length === 0 ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading plans…</p> : (
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
            {plans.map((plan) => (
              <div key={plan.name} className="rounded-2xl border border-[var(--line)] p-5">
                <div className="flex items-start justify-between gap-3"><div><h3 className="text-lg font-semibold">{plan.name === "Professional" ? "Growth" : plan.name === "Enterprise" ? "Custom Plan" : plan.name}</h3><p className="mt-1 text-xs text-[var(--ink-soft)]">{plan.interval === "custom" ? "Custom quote" : "Monthly checkout · INR"}</p></div><CreditCard className="h-5 w-5 text-[var(--teal)]" aria-hidden="true" /></div>
                <label className="mt-5 block text-xs font-semibold text-[var(--ink-soft)]">{plan.name === "Enterprise" ? "Monthly checkout total · blank for custom quote" : "Monthly checkout total · GST included"}
                  <input type="number" min="0.01" step="0.01" value={drafts[plan.name] ?? ""} onChange={(event) => setDrafts((current) => ({ ...current, [plan.name]: event.target.value }))} placeholder={plan.name === "Enterprise" ? "Custom quote" : "Enter amount in rupees"} className="mt-2 min-h-11 w-full rounded-xl border border-[var(--line)] px-3 text-sm font-normal text-[var(--ink)]" />
                </label>
                <p className="mt-2 text-xs text-[var(--ink-soft)]">Current checkout total: {money(plan.price, plan.currency)}{plan.price != null ? " / month · GST included" : ""}</p>
                {plan.price != null && <p className="mt-1 text-xs text-[var(--ink-soft)]">Homepage and settings list price: {money(Math.round(plan.price * 0.82), plan.currency)} / month · GST not included</p>}
                <button type="button" onClick={() => void savePlan(plan)} disabled={savingPlan !== null} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white disabled:opacity-50">
                  {savingPlan === plan.name && <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />}{savingPlan === plan.name ? "Saving…" : "Save price"}
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Consultancy subscriptions" subtitle={`${pagination.total.toLocaleString("en-IN")} workspaces · current plan, billing status, renewal date, and user count`} />
        <form className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
          <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3"><Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" /><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search consultancy, slug, or workspace ID" aria-label="Search subscriptions" className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-soft)]/70" /></label>
          <button type="submit" className="min-h-11 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--teal)]">Search</button>
          <button type="button" onClick={() => void load()} className="min-h-11 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold">Refresh</button>
        </form>
        {error && subscriptions.length === 0 ? <p role="alert" className="p-6 text-sm text-rose-700">{error}</p> : loading && subscriptions.length === 0 ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading subscriptions…</p> : subscriptions.length ? (
          <>
            <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Consultancy", "Plan", "Current price", "Status", "Activated", "Renewal due", "Users", "Last payment"].map((label) => <th key={label} className="whitespace-nowrap px-4 py-3 font-semibold">{label}</th>)}</tr></thead>
              <tbody className="divide-y divide-[var(--line)]">{subscriptions.map((row) => <tr key={row.consultancyId} className="hover:bg-[var(--paper)]/60">
                <td className="px-4 py-4"><p className="font-semibold">{row.consultancy}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{row.slug || row.consultancyId}</p></td>
                <td className="whitespace-nowrap px-4 py-4">{displayWorkspacePlanName(row.plan)}</td><td className="whitespace-nowrap px-4 py-4">{money(row.planPrice, row.currency)}</td>
                <td className="px-4 py-4"><span className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold capitalize">{row.status}</span></td>
                <td className="whitespace-nowrap px-4 py-4 text-[var(--ink-soft)]">{row.activatedAt ? new Date(row.activatedAt).toLocaleDateString("en-IN") : "—"}</td>
                <td className="whitespace-nowrap px-4 py-4 text-[var(--ink-soft)]">{row.dueAt ? new Date(row.dueAt).toLocaleDateString("en-IN") : "—"}</td>
                <td className="px-4 py-4 tabular-nums">{row.users.toLocaleString("en-IN")}</td>
                <td className="whitespace-nowrap px-4 py-4">{row.latestPaymentAmount == null ? "—" : money(row.latestPaymentAmount / 100, row.currency)}{row.latestPaymentAt ? <span className="mt-1 block text-xs text-[var(--ink-soft)]">{new Date(row.latestPaymentAt).toLocaleDateString("en-IN")}</span> : null}</td>
              </tr>)}</tbody>
            </table></div>
            <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-4"><p className="text-xs text-[var(--ink-soft)]">Page {pagination.page} of {Math.max(1, pagination.pages)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Previous</button><button type="button" disabled={page >= pagination.pages || loading} onClick={() => setPage((current) => current + 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Next</button></div></div>
          </>
        ) : <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{loading ? "Refreshing subscriptions…" : "No consultancy subscriptions found."}</p>}
      </Card>
    </div>
  );
}

type FailedPaymentItem = {
  id: string; consultancy: string; slug: string; adminName: string; email: string; phone: string;
  plan: string; amount: number; currency: string; orderId: string; paymentId: string;
  code: string; description: string; reason: string; method: string; providerStatus: string;
  providerVerified: boolean; failedAt: string;
};

function FailedPlatformPaymentsPage() {
  const [items, setItems] = useState<FailedPaymentItem[]>([]);
  const [summary, setSummary] = useState({ totalFailedAttempts: 0, providerVerified: 0, reportedUnverified: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, pages: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const money = (amount: number, currency = "INR") => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount || 0);
  const load = async () => {
    setLoading(true); setError("");
    try {
      const response: any = await adminApi.platformFailedPayments.list({ page, limit: 25, search });
      setItems(response.data || []);
      setSummary(response.summary || { totalFailedAttempts: 0, providerVerified: 0, reportedUnverified: 0 });
      setPagination(response.pagination || { page: 1, limit: 25, total: 0, pages: 0 });
    } catch (loadError: any) { setError(loadError?.message || "Could not load failed subscription payments."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [page, search]);
  return (
    <Card>
      <CardHeader title="Failed subscription payments" subtitle="Payment attempts reported by consultancy admins, with provider confirmation where available." />
      <div className="grid gap-3 border-b border-[var(--line)] p-5 sm:grid-cols-3">
        <div className="rounded-xl bg-[var(--paper)] p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Failed attempts</p><p className="mt-2 text-2xl font-semibold">{summary.totalFailedAttempts.toLocaleString("en-IN")}</p></div>
        <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Provider verified</p><p className="mt-2 text-2xl font-semibold text-emerald-800">{summary.providerVerified.toLocaleString("en-IN")}</p></div>
        <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Reported, unverified</p><p className="mt-2 text-2xl font-semibold text-amber-900">{summary.reportedUnverified.toLocaleString("en-IN")}</p></div>
      </div>
      <form className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3"><Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" /><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search consultancy, admin, order or reason" aria-label="Search failed payments" className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" /></label>
        <button type="submit" className="min-h-11 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white">Search</button>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold">Refresh</button>
      </form>
      {error ? <p role="alert" className="p-6 text-sm text-rose-700">{error}</p> : loading && !items.length ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading failed payments…</p> : items.length ? (
        <>
          <div className="overflow-x-auto"><table className="w-full min-w-[1150px] text-left text-sm">
            <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Consultancy / admin", "Plan", "Amount", "Failed at", "Reason", "Payment method", "Verification", "Order ID"].map((heading) => <th key={heading} className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-[var(--line)]">{items.map((item) => <tr key={item.id} className="hover:bg-[var(--paper)]/60">
              <td className="px-4 py-4"><p className="font-semibold">{item.consultancy}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{item.adminName} · {item.email || item.phone || item.slug}</p></td>
              <td className="whitespace-nowrap px-4 py-4">{item.plan}</td><td className="whitespace-nowrap px-4 py-4 font-semibold">{money(item.amount, item.currency)}</td>
              <td className="whitespace-nowrap px-4 py-4">{new Date(item.failedAt).toLocaleString("en-IN")}</td>
              <td className="max-w-64 px-4 py-4"><p className="font-medium">{item.reason || item.code || "Payment failed"}</p><p className="mt-1 truncate text-xs text-[var(--ink-soft)]" title={item.description}>{item.description || "—"}</p></td>
              <td className="whitespace-nowrap px-4 py-4 capitalize">{item.method || "—"}</td>
              <td className="whitespace-nowrap px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.providerVerified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{item.providerVerified ? "Provider verified" : "Unverified report"}</span></td>
              <td className="max-w-44 truncate px-4 py-4 font-mono text-xs" title={item.orderId}>{item.orderId}</td>
            </tr>)}</tbody>
          </table></div>
          <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-4"><p className="text-xs text-[var(--ink-soft)]">Page {pagination.page} of {Math.max(1, pagination.pages)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Previous</button><button type="button" disabled={page >= pagination.pages || loading} onClick={() => setPage((current) => current + 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Next</button></div></div>
        </>
      ) : <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{loading ? "Refreshing failed payments…" : "No failed subscription payment attempts recorded."}</p>}
    </Card>
  );
}

type IntegrationStatusItem = { consultancyId: string; consultancy: string; slug: string; workspaceStatus: string; adminEmail: string; contactNumber: string; connected: boolean | null; status: string; provider: string; configuredAt: string | null };

function PlatformIntegrationStatusPage({ channel }: { channel: "email" | "whatsapp" }) {
  const [items, setItems] = useState<IntegrationStatusItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, connected: 0, notConnected: 0, unknown: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, pages: 0 });
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true); setError("");
    try {
      const response: any = await adminApi.platformIntegrations.list(channel, { page, limit: 25, search });
      setItems(response.data || []);
      setSummary(response.summary || { total: 0, connected: 0, notConnected: 0, unknown: 0 });
      setPagination(response.pagination || { page: 1, limit: 25, total: 0, pages: 0 });
    } catch (loadError: any) { setError(loadError?.message || `Could not load ${channel} connections.`); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, [channel, page, search]);
  const label = channel === "email" ? "Email" : "WhatsApp";
  return (
    <Card>
      <CardHeader title={`${label} connection status`} subtitle="Connection status is based on credentials saved by each consultancy admin. No test message is sent from this page." />
      <div className="grid gap-3 border-b border-[var(--line)] p-5 sm:grid-cols-3">
        <div className="rounded-xl bg-[var(--paper)] p-4"><p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Consultancies</p><p className="mt-2 text-2xl font-semibold">{summary.total.toLocaleString("en-IN")}</p></div>
        <div className="rounded-xl bg-emerald-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Connected</p><p className="mt-2 text-2xl font-semibold text-emerald-800">{summary.connected.toLocaleString("en-IN")}</p></div>
        <div className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Not connected</p><p className="mt-2 text-2xl font-semibold text-amber-900">{summary.notConnected.toLocaleString("en-IN")}</p></div>
      </div>
      <form className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); }}>
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3"><Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" /><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder={`Search consultancy for ${label}`} aria-label={`Search ${label} connections`} className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400" /></label>
        <button type="submit" className="min-h-11 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white">Search</button>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold">Refresh</button>
      </form>
      {error ? <p role="alert" className="p-6 text-sm text-rose-700">{error}</p> : loading && !items.length ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading integration status…</p> : items.length ? (
        <>
          <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Consultancy", "Admin email", "Contact", "Provider", "Connection", "Workspace"].map((heading) => <th key={heading} className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
            <tbody className="divide-y divide-[var(--line)]">{items.map((item) => <tr key={item.consultancyId} className="hover:bg-[var(--paper)]/60">
              <td className="px-4 py-4"><p className="font-semibold">{item.consultancy}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{item.slug || item.consultancyId}</p></td>
              <td className="px-4 py-4">{item.adminEmail || "—"}</td><td className="whitespace-nowrap px-4 py-4">{item.contactNumber || "—"}</td>
              <td className="whitespace-nowrap px-4 py-4 capitalize">{item.provider ? item.provider.replace(/_/g, " ") : "—"}</td>
              <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.status === "connected" ? "bg-emerald-50 text-emerald-700" : item.status === "unknown" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-800"}`}>{item.status === "connected" ? "Connected" : item.status === "unknown" ? "Status unavailable" : "Not connected"}</span></td>
              <td className="px-4 py-4 capitalize">{item.workspaceStatus}</td>
            </tr>)}</tbody>
          </table></div>
          <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-4"><p className="text-xs text-[var(--ink-soft)]">Page {pagination.page} of {Math.max(1, pagination.pages)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Previous</button><button type="button" disabled={page >= pagination.pages || loading} onClick={() => setPage((current) => current + 1)} className="min-h-9 rounded-lg border border-[var(--line)] px-3 text-xs disabled:opacity-40">Next</button></div></div>
        </>
      ) : <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{loading ? "Refreshing connection status…" : `No consultancy records found for ${label}.`}</p>}
    </Card>
  );
}

type ResourceColumn = { label: string; key: string };
function readPath(value: any, path: string) { return path.split(".").reduce((current, part) => current?.[part], value); }
function renderCell(value: any) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value instanceof Date || (typeof value === "string" && /(?:At|Time|Date)$/.test(value))) {
    const date = new Date(value); if (Number.isFinite(date.getTime())) return date.toLocaleString("en-IN");
  }
  if (typeof value === "object") return JSON.stringify(value).slice(0, 110);
  return String(value);
}

function PlatformRecordsPage({ title, subtitle, load, rowsKey, columns, emptyMessage }: {
  title: string; subtitle: string; load: () => Promise<any>; rowsKey?: string; columns: ResourceColumn[]; emptyMessage: string;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = async () => {
    setLoading(true); setError("");
    try {
      const response = await load();
      const payload = response.data || {};
      const records = rowsKey ? readPath(payload, rowsKey) : payload;
      setRows(Array.isArray(records) ? records : []);
      setSummary(payload && !Array.isArray(payload) ? payload : response.summary || {});
    } catch (loadError: any) { setError(loadError?.message || `Could not load ${title.toLowerCase()}.`); }
    finally { setLoading(false); }
  };
  useEffect(() => { void refresh(); }, []);
  return <Card>
    <CardHeader title={title} subtitle={subtitle} />
    {Object.entries(summary).filter(([key, value]) => !Array.isArray(value) && value !== null && typeof value !== "object").length > 0 && (
      <div className="grid gap-3 border-b border-[var(--line)] p-5 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(summary).filter(([key, value]) => !Array.isArray(value) && value !== null && typeof value !== "object").slice(0, 4).map(([key, value]) => <div key={key} className="rounded-xl bg-[var(--paper)] p-4"><p className="text-xs font-semibold capitalize text-[var(--ink-soft)]">{key.replace(/([A-Z])/g, " $1")}</p><p className="mt-2 text-xl font-semibold">{renderCell(value)}</p></div>)}
      </div>
    )}
    {error ? <p role="alert" className="p-6 text-sm text-rose-700">{error}<button type="button" onClick={() => void refresh()} className="ml-2 font-semibold underline">Retry</button></p> : loading && !rows.length ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading platform data…</p> : rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{columns.map((column) => <th key={column.key} className="whitespace-nowrap px-4 py-3 font-semibold">{column.label}</th>)}</tr></thead><tbody className="divide-y divide-[var(--line)]">{rows.map((row, index) => <tr key={row.id || row._id || row.requestId || index} className="hover:bg-[var(--paper)]/60">{columns.map((column) => <td key={column.key} className="max-w-80 px-4 py-3.5" title={renderCell(readPath(row, column.key))}>{renderCell(readPath(row, column.key))}</td>)}</tr>)}</tbody></table></div> : <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{emptyMessage}</p>}
    <div className="flex justify-end border-t border-[var(--line)] px-5 py-3"><button type="button" onClick={() => void refresh()} disabled={loading} className="text-xs font-semibold text-[var(--teal)] disabled:opacity-50">Refresh data</button></div>
  </Card>;
}

function PlatformMaintenanceSettings() {
  const [enabled, setEnabled] = useState(false);
  const [lockedByServer, setLockedByServer] = useState(false);
  const [message, setMessage] = useState("We are performing scheduled maintenance. Please try again soon.");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  useEffect(() => {
    adminApi.platformMaintenance.get().then((response: any) => {
      const data = response.data || response; setEnabled(Boolean(data.enabled)); setMessage(data.message || message); setLockedByServer(Boolean(data.overridden));
    }).catch((loadError: any) => setError(loadError?.message || "Could not load maintenance mode settings.")).finally(() => setLoading(false));
  }, []);
  const save = async (nextEnabled = enabled) => {
    setSaving(true); setError(""); setSuccess("");
    try {
      const response: any = await adminApi.platformMaintenance.update({ enabled: nextEnabled, message });
      const data = response.data || response; setEnabled(Boolean(data.enabled)); setLockedByServer(Boolean(data.overridden));
      setSuccess(data.enabled ? "Maintenance mode is on. Tenant requests and background notifications are paused." : "Maintenance mode is off. Tenant access is restored.");
    } catch (saveError: any) { setError(saveError?.message || "Could not update maintenance mode."); }
    finally { setSaving(false); }
  };
  return <Card>
    <CardHeader title="Maintenance mode" subtitle="Pause tenant website access, API requests, sockets, and scheduled notifications. Super admins retain access." />
    <div className="space-y-5 p-5 sm:p-6">
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}{success && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{success}</p>}
      {lockedByServer ? <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Maintenance mode is disabled by the server configuration. The website and API remain available even if an older saved setting is enabled.</p> : <label className="block text-sm font-semibold">Message shown to users<textarea rows={3} maxLength={500} value={message} onChange={(event) => setMessage(event.target.value)} className="mt-2 block w-full rounded-xl border border-[var(--line)] px-4 py-3 font-normal" /></label>}
      <div className={`flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${enabled ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
        <div><p className={`font-semibold ${enabled ? "text-rose-800" : "text-emerald-800"}`}>Maintenance mode is {enabled ? "ON" : "OFF"}</p><p className="mt-1 text-sm text-[var(--ink-soft)]">{enabled ? "Tenant traffic is blocked until you turn this off." : "The website and API are available to tenant users."}</p></div>
        {!lockedByServer && <button type="button" onClick={() => void save(!enabled)} disabled={loading || saving} className={`min-h-11 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-50 ${enabled ? "bg-emerald-700" : "bg-rose-700"}`}>{saving ? "Applying…" : enabled ? "Turn maintenance off" : "Turn maintenance on"}</button>}
      </div>
      {!loading && !lockedByServer && <button type="button" onClick={() => void save(enabled)} disabled={saving} className="min-h-10 rounded-lg border border-[var(--line)] px-4 text-sm font-semibold disabled:opacity-50">Save message</button>}
    </div>
  </Card>;
}

function PlatformFeatureSettingsPage() {
  const [flags, setFlags] = useState<any[]>([]);
  const [limits, setLimits] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    adminApi.platformFeatureSettings.get().then((response: any) => { const data = response.data || response; setFlags(data.flags || []); setLimits(data.planLimits || []); })
      .catch((error: any) => setMessage(error?.message || "Could not load feature settings."))
      .finally(() => setLoading(false));
  }, []);
  const save = async () => {
    setSaving(true); setMessage("");
    try { await adminApi.platformFeatureSettings.update({ flags: flags.map(({ key, enabled }) => ({ key, enabled })), planLimits: limits.map(({ plan, maxUsers }) => ({ plan, maxUsers: maxUsers === "" ? null : maxUsers === null ? null : Number(maxUsers) })) }); setMessage("Feature flags and seat limits saved."); }
    catch (error: any) { setMessage(error?.message || "Could not save platform settings."); }
    finally { setSaving(false); }
  };
  return <Card>
    <CardHeader title="Feature flags & user limits" subtitle="Control platform-wide capabilities and the maximum staff seats for each plan." />
    {message && <p role="status" className="mx-5 mt-4 rounded-xl bg-[var(--paper)] p-3 text-sm text-[var(--ink-soft)]">{message}</p>}
    {loading ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading feature controls…</p> : <div className="grid gap-6 p-5 lg:grid-cols-2">
      <section className="space-y-3"><h3 className="font-semibold">Platform features</h3>{flags.map((flag) => <label key={flag.key} className="flex items-start gap-3 rounded-xl border border-[var(--line)] p-4"><input type="checkbox" checked={Boolean(flag.enabled)} onChange={(event) => setFlags((current) => current.map((item) => item.key === flag.key ? { ...item, enabled: event.target.checked } : item))} className="mt-1 h-4 w-4 accent-[var(--teal)]" /><span><span className="block text-sm font-semibold">{flag.label}</span><span className="mt-1 block text-xs leading-5 text-[var(--ink-soft)]">{flag.description}</span></span></label>)}</section>
      <section className="space-y-3"><h3 className="font-semibold">Staff seats per plan</h3>{limits.map((limit) => <label key={limit.plan} className="flex items-center justify-between gap-4 rounded-xl border border-[var(--line)] p-4 text-sm"><span className="font-semibold">{limit.plan}</span><input type="number" min="1" max="10000" value={limit.maxUsers ?? ""} placeholder="Unlimited" onChange={(event) => setLimits((current) => current.map((item) => item.plan === limit.plan ? { ...item, maxUsers: event.target.value === "" ? null : Number(event.target.value) } : item))} className="min-h-10 w-32 rounded-lg border border-[var(--line)] px-3 text-right" /></label>)}</section>
      <button type="button" onClick={() => void save()} disabled={saving} className="min-h-11 justify-self-start rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save feature settings"}</button>
    </div>}
  </Card>;
}

function PlatformSupportPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = async () => { setLoading(true); setError(""); try { const response: any = await adminApi.platformSupportTickets.list({ page: 1, limit: 50 }); setTickets(response.data || []); } catch (err: any) { setError(err?.message || "Could not load support tickets."); } finally { setLoading(false); } };
  useEffect(() => { void load(); }, []);
  const update = async (ticket: any, status: string) => { try { await adminApi.platformSupportTickets.update(ticket._id, { status }); await load(); } catch (err: any) { setError(err?.message || "Could not update this request."); } };
  return <Card><CardHeader title="Support, contact enquiries & feature requests" subtitle="Website contact form messages and requests from consultancy workspaces appear here." action={<button type="button" onClick={() => void load()} className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-semibold">Refresh</button>} />{error && <p role="alert" className="p-4 text-sm text-rose-700">{error}</p>}{loading ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading enquiries…</p> : tickets.length ? <div className="divide-y divide-[var(--line)]">{tickets.map((ticket) => <article key={ticket._id} className="grid gap-4 p-5 lg:grid-cols-[1fr_auto]"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{ticket.subject}</h3><span className={`rounded-full px-2 py-1 text-[11px] font-semibold ${ticket.source === "contact_form" ? "bg-sky-50 text-sky-800" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>{ticket.source === "contact_form" ? "Website contact" : "Workspace request"}</span><span className="rounded-full bg-[var(--paper)] px-2 py-1 text-[11px] font-semibold capitalize">{ticket.category.replace("_", " ")}</span><span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-semibold capitalize text-amber-800">{ticket.status.replace("_", " ")}</span></div><p className="mt-2 whitespace-pre-line text-sm leading-6 text-[var(--ink-soft)]">{ticket.description}</p><p className="mt-2 text-xs text-[var(--ink-soft)]">{ticket.requesterName} · {ticket.requesterEmail} · {ticket.createdAt ? new Date(ticket.createdAt).toLocaleString("en-IN") : ""}</p>{ticket.response && <p className="mt-3 rounded-xl bg-[var(--paper)] p-3 text-sm">Response: {ticket.response}</p>}</div><select value={ticket.status} onChange={(event) => void update(ticket, event.target.value)} className="h-10 rounded-lg border border-[var(--line)] px-3 text-sm"><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></article>)}</div> : <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">No contact enquiries or support requests have been submitted yet.</p>}</Card>;
}

function PlatformAdminsPage() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [error, setError] = useState("");
  const load = async () => { try { const response: any = await adminApi.platformAdmins.list(); setAdmins(response.data || []); setError(""); } catch (err: any) { setError(err?.message || "Could not load platform admins."); } };
  useEffect(() => { void load(); }, []);
  const update = async (admin: any, field: "isActive" | "isLocked", value: boolean) => { try { const response: any = await adminApi.platformAdmins.update(admin._id, { [field]: value }); const saved = response.data || response; setAdmins((current) => current.map((item) => item._id === admin._id ? { ...item, ...saved } : item)); } catch (err: any) { setError(err?.message || "Could not update this admin account."); } };
  return <Card><CardHeader title="Platform admins & permissions" subtitle="Super-admin accounts and their platform-level access." />{error && <p role="alert" className="p-5 text-sm text-rose-700">{error}</p>}<div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Admin", "Role", "Permissions", "Last login", "Account", "Locked"].map((value) => <th key={value} className="px-4 py-3 font-semibold">{value}</th>)}</tr></thead><tbody className="divide-y divide-[var(--line)]">{admins.map((admin) => <tr key={admin._id}><td className="px-4 py-4"><p className="font-semibold">{admin.name}</p><p className="text-xs text-[var(--ink-soft)]">{admin.email}</p></td><td className="px-4 py-4">{admin.role}</td><td className="px-4 py-4 text-xs">Platform read · platform manage</td><td className="px-4 py-4">{admin.lastLogin ? new Date(admin.lastLogin).toLocaleString("en-IN") : "Never"}</td><td className="px-4 py-4"><input type="checkbox" checked={Boolean(admin.isActive)} onChange={(event) => void update(admin, "isActive", event.target.checked)} aria-label={`Active account for ${admin.name}`} /></td><td className="px-4 py-4"><input type="checkbox" checked={Boolean(admin.isLocked)} onChange={(event) => void update(admin, "isLocked", event.target.checked)} aria-label={`Locked account for ${admin.name}`} /></td></tr>)}</tbody></table></div></Card>;
}

function PlatformAnalyticsPage({ crm = false }: { crm?: boolean }) {
  const [data, setData] = useState<any>(null); const [error, setError] = useState("");
  useEffect(() => { const call = crm ? adminApi.platformCrmAnalytics.get() : adminApi.platformSaaSAnalytics.get(); call.then((response: any) => setData(response.data || response)).catch((err: any) => setError(err?.message || "Could not load analytics.")); }, [crm]);
  const metrics = data ? Object.entries(data).filter(([key, value]) => key !== "trend" && typeof value !== "object") : [];
  return <Card><CardHeader title={crm ? "CRM, revenue & growth analytics" : "SaaS, customer & usage analytics"} subtitle={crm ? "Tenant CRM records and consultancy transaction volume." : "Platform subscriptions and SaaS revenue only."} />{error ? <p role="alert" className="p-6 text-sm text-rose-700">{error}</p> : !data ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading platform analytics…</p> : <><div className="grid gap-3 border-b border-[var(--line)] p-5 sm:grid-cols-2 lg:grid-cols-4">{metrics.map(([key, value]) => <div key={key} className="rounded-xl bg-[var(--paper)] p-4"><p className="text-xs font-semibold capitalize text-[var(--ink-soft)]">{key.replace(/([A-Z])/g, " $1")}</p><p className="mt-2 text-2xl font-semibold">{typeof value === "number" && key.toLowerCase().includes("revenue") || key.toLowerCase().includes("volume") ? formatNumberMoney(Number(value)) : renderCell(value)}</p></div>)}</div><div className="overflow-x-auto p-5"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{Object.keys(data.trend?.[0] || {}).map((key) => <th key={key} className="px-4 py-3 font-semibold capitalize">{key.replace(/([A-Z])/g, " $1")}</th>)}</tr></thead><tbody className="divide-y divide-[var(--line)]">{(data.trend || []).map((row: any, index: number) => <tr key={index}>{Object.keys(data.trend?.[0] || {}).map((key) => <td key={key} className="px-4 py-3">{key.toLowerCase().includes("revenue") || key.toLowerCase().includes("volume") ? formatNumberMoney(Number(row[key])) : renderCell(row[key])}</td>)}</tr>)}</tbody></table></div></>}</Card>;
}

function formatNumberMoney(value: number) { return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0); }
function displayWorkspacePlanName(name?: string | null) { return name === "Professional" ? "Growth" : name === "Enterprise" ? "Custom Plan" : name || "Free Trial"; }

export function PlatformOwnerDashboardPage() {
  const reduce = useReducedMotion();
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("userRole");
  const [activeSection, setActiveSection] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [systemHealth, setSystemHealth] = useState<SystemHealthResponse | null>(null);
  const [systemHealthLoading, setSystemHealthLoading] = useState(false);
  const [systemHealthError, setSystemHealthError] = useState<string | null>(null);
  const [platformDashboard, setPlatformDashboard] = useState<PlatformDashboardResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [consultancyList, setConsultancyList] = useState<PlatformConsultancyListResponse | null>(null);
  const [consultancyListLoading, setConsultancyListLoading] = useState(false);
  const [consultancyListError, setConsultancyListError] = useState<string | null>(null);
  const [consultancySearchInput, setConsultancySearchInput] = useState("");
  const [consultancySearch, setConsultancySearch] = useState("");
  const [consultancyPage, setConsultancyPage] = useState(1);
  const [newSignups, setNewSignups] = useState<PlatformSignupResponse | null>(null);
  const [newSignupsLoading, setNewSignupsLoading] = useState(false);
  const [newSignupsError, setNewSignupsError] = useState<string | null>(null);
  const [newSignupsPage, setNewSignupsPage] = useState(1);
  const [trialWorkspaces, setTrialWorkspaces] = useState<PlatformSignupResponse | null>(null);
  const [trialWorkspacesLoading, setTrialWorkspacesLoading] = useState(false);
  const [trialWorkspacesError, setTrialWorkspacesError] = useState<string | null>(null);
  const [trialWorkspacesPage, setTrialWorkspacesPage] = useState(1);
  const [customerDirectory, setCustomerDirectory] = useState<PlatformSignupResponse | null>(null);
  const [customerDirectoryLoading, setCustomerDirectoryLoading] = useState(false);
  const [customerDirectoryError, setCustomerDirectoryError] = useState<string | null>(null);
  const [customerDirectoryPage, setCustomerDirectoryPage] = useState(1);
  const [invoices, setInvoices] = useState<PlatformInvoicesResponse | null>(null);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);
  const [invoiceSearchInput, setInvoiceSearchInput] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoiceDownloadId, setInvoiceDownloadId] = useState<string | null>(null);
  const currentDate = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());

  const loadSystemHealth = useCallback(async () => {
    if (!token || role !== "SUPER_ADMIN") return;
    setSystemHealthLoading(true);
    setSystemHealthError(null);
    try {
      const response = await adminApi.systemHealth.get();
      setSystemHealth(response);
    } catch (error) {
      console.error("Failed to load platform system health:", error);
      setSystemHealthError(error instanceof Error ? error.message : "Unable to load system health.");
    } finally {
      setSystemHealthLoading(false);
    }
  }, [token, role]);

  const loadPlatformDashboard = useCallback(async (customerLimit = 8) => {
    if (!token || role !== "SUPER_ADMIN") return;
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const response = await adminApi.platformDashboard.get({ months: 6, customerLimit });
      setPlatformDashboard(response);
    } catch (error) {
      console.error("Failed to load platform dashboard:", error);
      setDashboardError(error instanceof Error ? error.message : "Unable to load platform data.");
    } finally {
      setDashboardLoading(false);
    }
  }, [token, role]);

  const loadConsultancies = useCallback(async (page = 1, search = "") => {
    if (!token || role !== "SUPER_ADMIN") return;
    setConsultancyListLoading(true);
    setConsultancyListError(null);
    try {
      const response = await adminApi.consultancies.list({ page, limit: 20, search });
      setConsultancyList(response);
    } catch (error) {
      console.error("Failed to load platform consultancies:", error);
      setConsultancyListError(error instanceof Error ? error.message : "Unable to load consultancies.");
    } finally {
      setConsultancyListLoading(false);
    }
  }, [token, role]);

  const loadNewSignups = useCallback(async () => {
    if (!token || role !== "SUPER_ADMIN") return;
    setNewSignupsLoading(true);
    setNewSignupsError(null);
    try {
      setNewSignups(await adminApi.platformSignups.list({ page: newSignupsPage, days: 30, limit: 20 }));
    } catch (error) {
      setNewSignupsError(error instanceof Error ? error.message : "Unable to load new signups.");
    } finally {
      setNewSignupsLoading(false);
    }
  }, [token, role, newSignupsPage]);

  const loadTrialWorkspaces = useCallback(async () => {
    if (!token || role !== "SUPER_ADMIN") return;
    setTrialWorkspacesLoading(true);
    setTrialWorkspacesError(null);
    try {
      setTrialWorkspaces(await adminApi.platformTrials.list({ page: trialWorkspacesPage, limit: 20 }));
    } catch (error) {
      setTrialWorkspacesError(error instanceof Error ? error.message : "Unable to load trial workspaces.");
    } finally {
      setTrialWorkspacesLoading(false);
    }
  }, [token, role, trialWorkspacesPage]);

  const loadCustomerDirectory = useCallback(async () => {
    if (!token || role !== "SUPER_ADMIN") return;
    const segment = activeSection === "Active customers" ? "active" : activeSection === "Inactive customers" ? "inactive" : "suspended-churned";
    setCustomerDirectoryLoading(true);
    setCustomerDirectoryError(null);
    try {
      setCustomerDirectory(await adminApi.platformCustomers.list(segment, { page: customerDirectoryPage, limit: 20 }));
    } catch (error) {
      setCustomerDirectoryError(error instanceof Error ? error.message : "Unable to load customer records.");
    } finally {
      setCustomerDirectoryLoading(false);
    }
  }, [token, role, activeSection, customerDirectoryPage]);

  const loadPlatformInvoices = useCallback(async () => {
    if (!token || role !== "SUPER_ADMIN") return;
    setInvoicesLoading(true);
    setInvoicesError(null);
    try {
      setInvoices(await adminApi.platformInvoices.list({ page: invoicePage, limit: 25, search: invoiceSearch }));
    } catch (error) {
      setInvoicesError(error instanceof Error ? error.message : "Unable to load subscription invoices.");
    } finally { setInvoicesLoading(false); }
  }, [token, role, invoicePage, invoiceSearch]);

  const downloadPlatformInvoice = async (invoice: PlatformInvoiceItem) => {
    setInvoiceDownloadId(invoice.paymentId);
    try {
      const blob = await adminApi.platformInvoices.download(invoice.paymentId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${invoice.invoiceNumber}.pdf`;
      document.body.appendChild(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setInvoicesError(error instanceof Error ? error.message : "Unable to download this invoice.");
    } finally { setInvoiceDownloadId(null); }
  };

  useEffect(() => {
    void loadSystemHealth();
    void loadPlatformDashboard();
  }, [loadSystemHealth, loadPlatformDashboard]);

  useEffect(() => {
    const refreshWhenMaintenanceEnds = () => {
      void loadSystemHealth();
      void loadPlatformDashboard();
    };
    window.addEventListener("platform-maintenance-off", refreshWhenMaintenanceEnds);
    return () => window.removeEventListener("platform-maintenance-off", refreshWhenMaintenanceEnds);
  }, [loadSystemHealth, loadPlatformDashboard]);

  useEffect(() => {
    if (activeSection === "All consultancies") void loadConsultancies(consultancyPage, consultancySearch);
  }, [activeSection, consultancyPage, consultancySearch, loadConsultancies]);

  useEffect(() => {
    if (activeSection === "New signups") void loadNewSignups();
    if (activeSection === "Trials") void loadTrialWorkspaces();
    if (activeSection === "Revenue & invoices") void loadPlatformInvoices();
    if (["Active customers", "Inactive customers", "Suspended / churned"].includes(activeSection)) void loadCustomerDirectory();
  }, [activeSection, loadNewSignups, loadTrialWorkspaces, loadCustomerDirectory, loadPlatformInvoices]);

  const serviceStatusClass = (status?: string) => {
    const normalized = status?.toLowerCase();
    if (normalized === "operational" || normalized === "healthy" || normalized === "connected") {
      return "bg-emerald-50 text-emerald-700";
    }
    if (normalized === "configured") return "bg-sky-50 text-sky-700";
    if (normalized === "warning" || normalized === "degraded") return "bg-amber-50 text-amber-800";
    if (normalized === "error" || normalized === "critical" || normalized === "disconnected") {
      return "bg-rose-50 text-rose-700";
    }
    return "bg-[var(--paper)] text-[var(--ink-soft)]";
  };

  const statusLabel = (status?: string) => (status ? status.replace(/[_-]/g, " ") : "Unknown");
  const formatUptime = (seconds?: number) => {
    if (seconds === undefined || !Number.isFinite(seconds)) return "—";
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return [days > 0 ? `${days}d` : null, `${hours}h`, `${minutes}m`].filter(Boolean).join(" ");
  };
  const formatMoney = (amount: number, currency = "INR") => new Intl.NumberFormat("en-IN", {
    style: "currency", currency, maximumFractionDigits: 0,
  }).format(amount || 0);

  if (!token) return <Navigate to="/login" replace />;
  if (role !== "SUPER_ADMIN") return <Navigate to="/dashboard" replace />;

  const metrics = platformDashboard?.data.metrics;
  const metricValues: Record<string, number | undefined> = {
    "Total consultancies": metrics?.totalConsultancies,
    "Paying customers": metrics?.payingCustomers,
    Trials: metrics?.trials,
    "Total platform users": metrics?.totalPlatformUsers,
    "MRR · SaaS revenue": metrics?.mrr,
    "ARR · SaaS revenue": metrics?.arr,
    "Leads across platform": metrics?.leads,
    "Students across platform": metrics?.students,
  };

  const healthRows = systemHealth
    ? [
        { label: "Platform", icon: Server, status: systemHealth.data.platform.status, detail: `${systemHealth.data.platform.environment} · ${systemHealth.data.platform.nodeVersion} · uptime ${formatUptime(systemHealth.data.platform.uptimeSeconds)}` },
        { label: "Admin API", icon: Activity, status: systemHealth.data.adminApi.status, detail: systemHealth.data.platform.service },
        { label: "Database", icon: Database, status: systemHealth.data.database.status, detail: `${systemHealth.data.database.latencyMs} ms latency` },
        { label: "Background jobs", icon: Zap, status: systemHealth.data.backgroundJobs.status, detail: `Queue: ${systemHealth.data.backgroundJobs.notificationQueue} · scheduled jobs ${systemHealth.data.backgroundJobs.scheduledJobsInitialized ? "initialized" : "not initialized"}` },
        { label: systemHealth.data.paymentIntegration.provider, icon: CreditCard, status: systemHealth.data.paymentIntegration.status, detail: `Payment integration · ${systemHealth.data.paymentIntegration.check} check` },
        { label: "Email", icon: MessageSquare, status: systemHealth.data.messagingIntegration.email.status, detail: `Messaging integration · ${systemHealth.data.messagingIntegration.email.check} check` },
        { label: "WhatsApp", icon: MessageSquare, status: systemHealth.data.messagingIntegration.whatsapp.status, detail: `Messaging integration · ${systemHealth.data.messagingIntegration.whatsapp.check} check` },
        { label: "Web push", icon: Bell, status: systemHealth.data.messagingIntegration.webPush.status, detail: `Messaging integration · ${systemHealth.data.messagingIntegration.webPush.check} check` },
        { label: systemHealth.data.fileStorage.provider, icon: HardDrive, status: systemHealth.data.fileStorage.status, detail: `File storage · ${systemHealth.data.fileStorage.check} check` },
      ]
    : [];

  const healthPillClass = systemHealth
    ? systemHealth.status.toLowerCase() === "operational"
      ? "bg-emerald-50 text-emerald-700"
      : "bg-amber-50 text-amber-800"
    : systemHealthError
      ? "bg-rose-50 text-rose-700"
      : "bg-[var(--paper)] text-[var(--ink-soft)]";

  const healthDotClass = systemHealth
    ? systemHealth.status.toLowerCase() === "operational"
      ? "bg-emerald-500"
      : "bg-amber-500"
    : systemHealthError
      ? "bg-rose-500"
      : "bg-slate-400";

  return (
    <div className="gx-owner flex min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <style>{ownerStyles}</style>

      {/* Mobile scrim */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.button
            type="button"
            aria-label="Close navigation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-[var(--ink)]/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col bg-[var(--ink)] text-white/70 transition-transform duration-300 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--teal)] text-white">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="gx-display text-base font-semibold text-white">SOZO CRM</p>
              <p className="text-xs text-white/50">Platform control center</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Platform owner navigation" className="flex-1 overflow-y-auto px-3 py-6">
          {navigation.map(({ group, items }) => (
            <div key={group} className="mb-6">
              <p className="mb-2 px-3 text-xs font-medium text-white/40">{group}</p>
              <ul className="space-y-0.5">
                {items.map(({ label, icon: Icon }) => {
                  const active = activeSection === label;
                  return (
                    <li key={label}>
                      <button
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => {
                          setActiveSection(label);
                          setSidebarOpen(false);
                        }}
                        className={`relative flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[13px] font-medium transition-colors ${
                          active ? "text-white" : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="owner-active-bg"
                            className="absolute inset-0 rounded-lg bg-white/10"
                            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                          />
                        )}
                        {active && (
                          <motion.span
                            layoutId="owner-active-bar"
                            className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-[#2DD4BF]"
                            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                          />
                        )}
                        <Icon className={`relative h-4 w-4 shrink-0 ${active ? "text-[#2DD4BF]" : ""}`} aria-hidden="true" />
                        <span className="relative truncate">{label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.06] p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-white">
              <Gauge className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{localStorage.getItem("userName") || "Platform owner"}</p>
              <p className="text-xs text-white/50">Super admin</p>
            </div>
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={async () => {
                await authApi.logout();
                window.location.assign("/login");
              }}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--line)] bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)] lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="hidden text-sm text-[var(--ink-soft)] sm:inline">Platform</span>
            <span className="hidden text-[var(--line)] sm:inline" aria-hidden="true">/</span>
            <h1 className="truncate text-sm font-semibold">{activeSection}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <label className="hidden h-10 w-64 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 focus-within:border-[var(--teal)] md:flex">
              <Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" />
              <input
                disabled
                aria-label="Platform global search"
                placeholder="Search platform (API required)"
                className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-soft)]/70"
              />
              <kbd className="rounded border border-[var(--line)] bg-white px-1.5 py-0.5 text-[10px] text-[var(--ink-soft)]">⌘K</kbd>
            </label>

            <span className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3 text-xs font-semibold ${healthPillClass}`}>
              <span className={`h-2 w-2 rounded-full ${healthDotClass}`} aria-hidden="true" />
              {systemHealth ? statusLabel(systemHealth.status) : systemHealthError ? "Health check failed" : "Checking health"}
            </span>

            <button
              type="button"
              disabled
              aria-label="Platform alerts unavailable"
              className="flex h-11 w-11 items-center justify-center rounded-lg text-[var(--ink-soft)]/50"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
            </button>
            <ChevronDown className="hidden h-4 w-4 text-[var(--ink-soft)] sm:block" aria-hidden="true" />
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] space-y-8 p-4 sm:p-6 lg:p-8">
          {/* Page heading */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm text-[var(--ink-soft)]">{currentDate}</p>
              <h2 className="gx-display mt-1 text-3xl font-medium">
                {activeSection === "Dashboard" ? "Platform overview" : activeSection}
              </h2>
              <p className="mt-2 text-sm text-[var(--ink-soft)]">SaaS operations and customer health at a glance.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold text-[var(--ink-soft)]/60"
              >
                <Download className="h-4 w-4" aria-hidden="true" /> Export
              </button>
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium text-[var(--ink-soft)]/60"
              >
                Last 30 days <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {dashboardError && (
            <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 sm:flex-row sm:items-center">
              <AlertTriangle className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
              <p className="flex-1 text-sm leading-6 text-rose-900">
                Platform dashboard data could not be loaded. {dashboardError}
              </p>
              <button
                type="button"
                onClick={() => void loadPlatformDashboard(8)}
                className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100"
              >
                Retry
              </button>
            </div>
          )}

          {activeSection === "Dashboard" ? (
            <>
              {/* KPIs */}
              <motion.section
                aria-label="Platform key performance indicators"
                variants={gridVariants}
                initial={reduce ? false : "hidden"}
                animate="show"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                {kpis.map(({ label, icon: Icon }) => {
                  const value = metricValues[label];
                  const formattedValue = value === undefined
                    ? "—"
                    : label.includes("revenue") ? formatMoney(value) : value.toLocaleString("en-IN");
                  const isLoading = dashboardLoading && !platformDashboard;
                  return (
                    <Card key={label} className="group p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-[var(--ink-soft)]">{label}</p>
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--teal-tint)] text-[var(--teal)] transition-transform duration-300 group-hover:scale-105">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                      <p className={`gx-display mt-4 text-3xl font-medium tabular-nums ${value === undefined ? "text-[var(--ink-soft)]/50" : ""} ${isLoading ? "animate-pulse" : ""}`}>
                        {isLoading ? "…" : formattedValue}
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-soft)]">
                        {label.includes("revenue") ? "Monthly subscription billing · INR" : "Live platform total"}
                      </p>
                    </Card>
                  );
                })}
              </motion.section>

              {/* Growth + health */}
              <motion.section
                variants={gridVariants}
                initial={reduce ? false : "hidden"}
                animate="show"
                className="grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)]"
              >
                <Card>
                  <CardHeader
                    title="SaaS growth"
                    subtitle="Customer and recurring revenue trends"
                    action={<span className="rounded-full bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-soft)]">Last 6 months</span>}
                  />
                  {platformDashboard ? (
                    <div className="h-[260px] px-4 py-5">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={platformDashboard.data.growth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid vertical={false} stroke="#E4DED3" strokeDasharray="3 3" />
                          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#4B5566", fontSize: 11 }} />
                          <YAxis yAxisId="customers" axisLine={false} tickLine={false} tick={{ fill: "#4B5566", fontSize: 11 }} allowDecimals={false} width={28} />
                          <YAxis
                            yAxisId="revenue"
                            orientation="right"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: "#4B5566", fontSize: 11 }}
                            tickFormatter={(value: number) => `₹${value >= 1000 ? `${Math.round(value / 1000)}k` : value}`}
                            width={44}
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(20,33,61,0.04)" }}
                            contentStyle={{ borderRadius: "12px", border: "1px solid #E4DED3", boxShadow: "0 8px 24px -8px rgba(20,33,61,0.2)" }}
                            formatter={(value: number, name: string) => [name === "SaaS revenue" ? formatMoney(value) : value, name]}
                          />
                          <Bar yAxisId="customers" dataKey="payingCustomers" name="Paying customers" fill="#14213D" radius={[6, 6, 0, 0]} barSize={18} />
                          <Bar yAxisId="revenue" dataKey="saasRevenue" name="SaaS revenue" fill="#0F766E" radius={[6, 6, 0, 0]} barSize={18} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <DataUnavailable className="min-h-[260px]" />
                  )}
                </Card>

                <Card>
                  <CardHeader
                    title="System health"
                    subtitle={
                      <>
                        {systemHealth?.data.platform.service || "Platform services and integrations"}
                        {systemHealth?.timestamp ? ` · checked ${new Date(systemHealth.timestamp).toLocaleTimeString()}` : ""}
                      </>
                    }
                    action={
                      <button
                        type="button"
                        onClick={() => void loadSystemHealth()}
                        disabled={systemHealthLoading}
                        aria-label="Refresh system health"
                        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[var(--line)] text-[var(--ink-soft)] transition hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:cursor-wait disabled:opacity-50"
                      >
                        <RefreshCw className={`h-4 w-4 ${systemHealthLoading ? "animate-spin" : ""}`} aria-hidden="true" />
                      </button>
                    }
                  />
                  {systemHealthError ? (
                    <div role="alert" className="px-6 py-6">
                      <p className="text-sm font-semibold text-rose-700">Unable to retrieve system health</p>
                      <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">{systemHealthError}</p>
                      <button
                        type="button"
                        onClick={() => void loadSystemHealth()}
                        className="mt-3 min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--teal)] hover:bg-[var(--teal-tint)]"
                      >
                        Try again
                      </button>
                    </div>
                  ) : systemHealthLoading && !systemHealth ? (
                    <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-[var(--ink-soft)]">
                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading system health…
                    </div>
                  ) : systemHealth ? (
                    <ul className="divide-y divide-[var(--line)] px-6">
                      {healthRows.map(({ label, icon: Icon, status, detail }) => (
                        <li key={label} className="flex items-start gap-3 py-3.5">
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-soft)]" aria-hidden="true" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{label}</p>
                            <p className="mt-0.5 text-xs leading-5 text-[var(--ink-soft)]">{detail}</p>
                          </div>
                          <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${serviceStatusClass(status)}`}>
                            {statusLabel(status)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <DataUnavailable className="min-h-48" />
                  )}
                </Card>
              </motion.section>

              {/* Customers + alerts */}
              <motion.section
                variants={gridVariants}
                initial={reduce ? false : "hidden"}
                animate="show"
                className="grid gap-6 xl:grid-cols-2"
              >
                <Card>
                  <CardHeader
                    title="Customer health"
                    subtitle="Usage, activity, subscription, and risk"
                    action={
                      <button
                        type="button"
                      onClick={() => setActiveSection("All consultancies")}
                        className="min-h-11 rounded-lg px-3 text-sm font-semibold text-[var(--teal)] hover:bg-[var(--teal-tint)]"
                      >
                      View all
                      </button>
                    }
                  />
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                      <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]">
                        <tr>
                          {["Consultancy", "Plan", "MRR", "Users", "Last activity", "Health"].map((heading) => (
                            <th key={heading} scope="col" className="px-5 py-3 font-semibold">{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      {platformDashboard && (
                        <tbody className="divide-y divide-[var(--line)]">
                          {platformDashboard.data.customers.map((customer) => (
                            <tr key={customer.consultancyId} className="transition-colors hover:bg-[var(--paper)]/60">
                              <td className="px-5 py-3.5">
                                <p className="font-semibold">{customer.name}</p>
                                <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{customer.shortCode}</p>
                              </td>
                              <td className="px-5 py-3.5 text-[var(--ink-soft)]">{displayWorkspacePlanName(customer.plan)}</td>
                              <td className="px-5 py-3.5 font-medium tabular-nums">{formatMoney(customer.mrr, customer.currency)}</td>
                              <td className="px-5 py-3.5 tabular-nums text-[var(--ink-soft)]">{customer.users}</td>
                              <td className="px-5 py-3.5 text-[var(--ink-soft)]">
                                {customer.lastActivityAt ? new Date(customer.lastActivityAt).toLocaleDateString() : "No sign-in"}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  title={customer.risk || undefined}
                                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                    customer.health === "Healthy"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : customer.health === "Suspended"
                                        ? "bg-rose-50 text-rose-700"
                                        : "bg-amber-50 text-amber-800"
                                  }`}
                                >
                                  {customer.health}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      )}
                    </table>
                    {platformDashboard && platformDashboard.data.customers.length === 0 && (
                      <p className="px-6 py-10 text-center text-sm text-[var(--ink-soft)]">No consultancies have been created yet.</p>
                    )}
                    {!platformDashboard && <DataUnavailable />}
                  </div>
                </Card>

                <Card>
                  <CardHeader title="Customer alerts" subtitle="Payment, usage, integration, and churn risks" />
                  {platformDashboard ? (
                    platformDashboard.data.alerts.length ? (
                      <ul className="divide-y divide-[var(--line)]">
                        {platformDashboard.data.alerts.map((alert, index) => (
                          <li key={`${alert.consultancyId}-${alert.message}-${index}`} className="flex items-start gap-3 px-6 py-4">
                            <span
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                                alert.severity === "high" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{alert.consultancy}</p>
                              <p className="mt-0.5 text-sm leading-6 text-[var(--ink-soft)]">{alert.message}</p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-6 py-10 text-center text-sm text-[var(--ink-soft)]">No customer risks detected.</p>
                    )
                  ) : (
                    <DataUnavailable />
                  )}
                </Card>
              </motion.section>

              {/* Revenue + activity */}
              <motion.section
                variants={gridVariants}
                initial={reduce ? false : "hidden"}
                animate="show"
                className="grid gap-6 xl:grid-cols-2"
              >
                <Card>
                  <CardHeader title="Revenue" subtitle="Two separate measures, never combined" />
                  <div className="grid gap-px bg-[var(--line)] sm:grid-cols-2">
                    <div className="bg-white p-6">
                      <p className="text-sm font-medium text-[var(--ink-soft)]">Platform SaaS revenue</p>
                      <p className="gx-display mt-3 text-3xl font-medium tabular-nums">
                        {platformDashboard ? formatMoney(platformDashboard.data.revenue.saasMrr) : "—"}
                      </p>
                      <p className="mt-2 text-xs leading-5 text-[var(--ink-soft)]">MRR · successful platform subscription charges</p>
                    </div>
                    <div className="bg-white p-6">
                      <p className="text-sm font-medium text-[var(--ink-soft)]">Consultancy transaction volume</p>
                      <p className="gx-display mt-3 text-3xl font-medium tabular-nums">
                        {platformDashboard
                          ? formatMoney(platformDashboard.data.revenue.tenantProcessedVolume, platformDashboard.data.revenue.tenantCurrency)
                          : "—"}
                      </p>
                      <p className="mt-2 text-xs leading-5 text-[var(--ink-soft)]">Tenant paid transactions · separate measure</p>
                    </div>
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center gap-3 border-b border-[var(--line)] px-6 py-5">
                    <h3 className="gx-display text-lg font-medium">Live platform activity</h3>
                    <span className="ml-auto flex items-center gap-2 text-[var(--ink-soft)]" aria-hidden="true">
                      <ArrowUpRight className="h-4 w-4" />
                      <ArrowDownRight className="h-4 w-4 opacity-40" />
                    </span>
                  </div>
                  {platformDashboard ? (
                    platformDashboard.data.activity.length ? (
                      <ul className="divide-y divide-[var(--line)]">
                        {platformDashboard.data.activity.map((item, index) => (
                          <li key={`${item.timestamp}-${index}`} className="flex items-center gap-3 px-6 py-3.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--teal-tint)] text-[var(--teal)]">
                              <Activity className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold capitalize">{item.action.replace(/[_-]/g, " ")}</p>
                              <p className="mt-0.5 truncate text-xs text-[var(--ink-soft)]">{item.consultancy} · {item.module}</p>
                            </div>
                            <time className="shrink-0 text-xs tabular-nums text-[var(--ink-soft)]">
                              {new Date(item.timestamp).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                            </time>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-6 py-10 text-center text-sm text-[var(--ink-soft)]">No activity was recorded in the last 30 days.</p>
                    )
                  ) : (
                    <DataUnavailable />
                  )}
                </Card>
              </motion.section>
            </>
          ) : activeSection === "All consultancies" ? (
            <Card>
              <CardHeader
                title="All consultancies"
                subtitle={consultancyList ? `${consultancyList.pagination.total.toLocaleString("en-IN")} workspaces` : "Platform customer directory"}
              />
              <form
                className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row"
                onSubmit={(event: FormEvent<HTMLFormElement>) => {
                  event.preventDefault();
                  setConsultancyPage(1);
                  setConsultancySearch(consultancySearchInput.trim());
                }}
              >
                <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3">
                  <Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" />
                  <input
                    value={consultancySearchInput}
                    onChange={(event) => setConsultancySearchInput(event.target.value)}
                    placeholder="Search name, slug or workspace code"
                    aria-label="Search consultancies"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-soft)]/70"
                  />
                </label>
                <button type="submit" className="min-h-11 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--teal)]">Search</button>
              </form>
              {consultancyListError ? (
                <div role="alert" className="p-6 text-sm text-rose-700">
                  <p>Could not load consultancy data. {consultancyListError}</p>
                  <button type="button" onClick={() => void loadConsultancies(consultancyPage, consultancySearch)} className="mt-3 font-semibold underline">Try again</button>
                </div>
              ) : consultancyListLoading && !consultancyList ? (
                <div className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading consultancies…</div>
              ) : consultancyList?.data.length ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1120px] text-left text-sm">
                      <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]">
                        <tr>
                          {["Consultancy", "Slug", "Slug URL", "Plan", "Activated", "Due date", "Users", "Contact", "Status"].map((heading) => (
                            <th key={heading} scope="col" className="whitespace-nowrap px-5 py-3 font-semibold">{heading}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {consultancyList.data.map((consultancy) => (
                          <tr key={consultancy.consultancyId} className="align-top transition-colors hover:bg-[var(--paper)]/60">
                            <td className="px-5 py-4"><p className="font-semibold">{consultancy.name}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{consultancy.consultancyId}</p></td>
                            <td className="px-5 py-4 font-medium text-[var(--ink-soft)]">{consultancy.slug}</td>
                            <td className="max-w-[240px] px-5 py-4"><a href={consultancy.slugUrl} target="_blank" rel="noreferrer" className="break-all text-xs font-medium text-[var(--teal)] underline-offset-4 hover:underline">{consultancy.slugUrl}</a></td>
                            <td className="whitespace-nowrap px-5 py-4">{displayWorkspacePlanName(consultancy.subscriptionPlan)}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{consultancy.subscriptionActivatedAt ? new Date(consultancy.subscriptionActivatedAt).toLocaleDateString() : "Not activated"}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-[var(--ink-soft)]">{consultancy.subscriptionDueDate ? new Date(consultancy.subscriptionDueDate).toLocaleDateString() : "—"}</td>
                            <td className="px-5 py-4 tabular-nums">{consultancy.totalUsers.toLocaleString("en-IN")}</td>
                            <td className="whitespace-nowrap px-5 py-4">{consultancy.contactNumber || "—"}</td>
                            <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${consultancy.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{consultancy.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-col gap-3 border-t border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[var(--ink-soft)]">
                      {consultancyList.pagination.total === 0 ? "No results" : `Showing ${(consultancyList.pagination.page - 1) * consultancyList.pagination.limit + 1}–${Math.min(consultancyList.pagination.page * consultancyList.pagination.limit, consultancyList.pagination.total)} of ${consultancyList.pagination.total}`}
                    </p>
                    <div className="flex gap-2">
                      <button type="button" disabled={consultancyPage <= 1 || consultancyListLoading} onClick={() => setConsultancyPage((page) => page - 1)} className="min-h-10 rounded-lg border border-[var(--line)] px-4 text-sm font-medium disabled:opacity-40">Previous</button>
                      <span className="flex min-h-10 items-center px-2 text-xs text-[var(--ink-soft)]">Page {consultancyList.pagination.page} of {Math.max(consultancyList.pagination.pages, 1)}</span>
                      <button type="button" disabled={consultancyPage >= consultancyList.pagination.pages || consultancyListLoading} onClick={() => setConsultancyPage((page) => page + 1)} className="min-h-10 rounded-lg border border-[var(--line)] px-4 text-sm font-medium disabled:opacity-40">Next</button>
                    </div>
                  </div>
                </>
              ) : (
                <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{consultancyListLoading ? "Refreshing consultancies…" : "No consultancies match this search."}</p>
              )}
            </Card>
          ) : activeSection === "New signups" ? (
            <SignupDirectory
              title="New signups"
              subtitle="Workspaces created in the last 30 days"
              mode="signups"
              response={newSignups}
              loading={newSignupsLoading}
              error={newSignupsError}
              onRetry={() => void loadNewSignups()}
              onPageChange={setNewSignupsPage}
            />
          ) : activeSection === "Trials" ? (
            <SignupDirectory
              title="Trial workspaces"
              subtitle="Free trial status and expiry"
              mode="trials"
              response={trialWorkspaces}
              loading={trialWorkspacesLoading}
              error={trialWorkspacesError}
              onRetry={() => void loadTrialWorkspaces()}
              onPageChange={setTrialWorkspacesPage}
            />
          ) : activeSection === "Subscriptions & plans" ? (
            <PlatformSubscriptionsPlans />
          ) : activeSection === "Failed payments & refunds" ? (
            <FailedPlatformPaymentsPage />
          ) : activeSection === "WhatsApp & messaging" ? (
            <PlatformIntegrationStatusPage channel="whatsapp" />
          ) : activeSection === "Email, SMS & webhooks" ? (
            <PlatformIntegrationStatusPage channel="email" />
          ) : activeSection === "Revenue & invoices" ? (
            <Card>
              <CardHeader
                title="Subscription revenue & invoices"
                subtitle="Successful platform subscription payments · consultancy owner billing details"
              />
              <div className="grid gap-4 border-b border-[var(--line)] p-5 sm:grid-cols-2">
                <div className="rounded-xl bg-[var(--paper)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Paid subscription invoices</p>
                  <p className="mt-2 text-2xl font-semibold">{invoices?.summary.invoiceCount.toLocaleString("en-IN") ?? "—"}</p>
                </div>
                <div className="rounded-xl bg-[var(--teal-tint)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Platform subscription revenue</p>
                  <p className="mt-2 text-2xl font-semibold">{invoices ? formatMoney(invoices.summary.paidRevenue, invoices.summary.currency) : "—"}</p>
                </div>
              </div>
              <form className="flex flex-col gap-3 border-b border-[var(--line)] p-5 sm:flex-row" onSubmit={(event) => { event.preventDefault(); setInvoicePage(1); setInvoiceSearch(invoiceSearchInput.trim()); }}>
                <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3">
                  <Search className="h-4 w-4 text-[var(--ink-soft)]" aria-hidden="true" />
                  <input value={invoiceSearchInput} onChange={(event) => setInvoiceSearchInput(event.target.value)} placeholder="Search consultancy, admin, email or invoice" aria-label="Search invoices" className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-soft)]/70" />
                </label>
                <button type="submit" className="min-h-11 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--teal)]">Search</button>
              </form>
              {invoicesError ? (
                <div role="alert" className="p-6 text-sm text-rose-700">Could not load invoice data. {invoicesError}<button type="button" onClick={() => void loadPlatformInvoices()} className="ml-2 font-semibold underline">Try again</button></div>
              ) : invoicesLoading && !invoices ? (
                <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading invoices…</p>
              ) : invoices?.data.length ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[1180px] text-left text-sm">
                      <thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Consultancy", "Admin user", "Contact number", "Email", "Plan", "Amount", "Paid on", "Invoice", "Email status"].map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {invoices.data.map((invoice) => (
                          <tr key={invoice.paymentId} className="hover:bg-[var(--paper)]/60">
                            <td className="px-4 py-4"><p className="font-semibold">{invoice.consultancyName}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{invoice.workspaceCode}</p></td>
                            <td className="px-4 py-4">{invoice.userName || "—"}</td>
                            <td className="whitespace-nowrap px-4 py-4">{invoice.phone || "—"}</td>
                            <td className="px-4 py-4">{invoice.email || "—"}</td>
                            <td className="whitespace-nowrap px-4 py-4">{invoice.plan}</td>
                            <td className="whitespace-nowrap px-4 py-4 font-semibold">{formatMoney(invoice.amount, invoice.currency)}</td>
                            <td className="whitespace-nowrap px-4 py-4">{invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString("en-IN") : "—"}</td>
                            <td className="px-4 py-4"><button type="button" onClick={() => void downloadPlatformInvoice(invoice)} disabled={invoiceDownloadId === invoice.paymentId} className="inline-flex items-center gap-2 font-semibold text-[var(--teal)] hover:underline disabled:opacity-50">{invoiceDownloadId === invoice.paymentId ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}{invoice.invoiceNumber}</button></td>
                            <td className="px-4 py-4"><span title={invoice.invoiceEmailError || undefined} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${invoice.invoiceEmailStatus === "sent" ? "bg-emerald-50 text-emerald-700" : invoice.invoiceEmailStatus === "failed" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{invoice.invoiceEmailStatus}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-col gap-3 border-t border-[var(--line)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[var(--ink-soft)]">{invoices.pagination.total ? `Showing ${(invoices.pagination.page - 1) * invoices.pagination.limit + 1}–${Math.min(invoices.pagination.page * invoices.pagination.limit, invoices.pagination.total)} of ${invoices.pagination.total}` : "No invoices"}</p>
                    <div className="flex gap-2"><button type="button" disabled={invoicePage <= 1 || invoicesLoading} onClick={() => setInvoicePage((page) => page - 1)} className="min-h-10 rounded-lg border border-[var(--line)] px-4 text-sm font-medium disabled:opacity-40">Previous</button><span className="flex min-h-10 items-center px-2 text-xs text-[var(--ink-soft)]">Page {invoices.pagination.page} of {Math.max(invoices.pagination.pages, 1)}</span><button type="button" disabled={invoicePage >= invoices.pagination.pages || invoicesLoading} onClick={() => setInvoicePage((page) => page + 1)} className="min-h-10 rounded-lg border border-[var(--line)] px-4 text-sm font-medium disabled:opacity-40">Next</button></div>
                  </div>
                </>
              ) : (
                <p className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{invoicesLoading ? "Refreshing invoices…" : "No successful subscription payments yet."}</p>
              )}
            </Card>
          ) : activeSection === "Platform settings" ? (
            <div className="space-y-6"><PlatformMaintenanceSettings /><PlatformInvoiceBrandingSettings /></div>
          ) : activeSection === "AI calling profiles" ? (
            <PlatformAICallProfilesPage />
          ) : activeSection === "Activity monitor" ? (
            <PlatformRecordsPage title="Activity monitor" subtitle="Recent platform and consultancy activity with live session counts." load={() => adminApi.platformActivity.list(100)} rowsKey="activities" columns={[{ label: "Time", key: "timestamp" }, { label: "User", key: "userId.name" }, { label: "Email", key: "userId.email" }, { label: "Role", key: "userId.role" }, { label: "Action", key: "action" }, { label: "Module", key: "module" }]} emptyMessage="No recent activity is available." />
          ) : activeSection === "Background jobs" ? (
            <PlatformRecordsPage title="Background jobs" subtitle="Scheduler and queue status from the running API process." load={() => adminApi.platformBackgroundJobs.get()} columns={[{ label: "Status", key: "status" }, { label: "Queue", key: "queue" }, { label: "Scheduler initialized", key: "scheduledJobsInitialized" }, { label: "Initialized at", key: "initializedAt" }, { label: "Maintenance mode", key: "maintenanceMode" }, { label: "Uptime (seconds)", key: "processUptimeSeconds" }]} emptyMessage="Background job status is unavailable." />
          ) : activeSection === "System health & errors" ? (
            <Card><CardHeader title="System health & errors" subtitle="Current health checks for the API, database, scheduled jobs, and integrations." />{systemHealthLoading && !systemHealth ? <p className="p-10 text-center text-sm text-[var(--ink-soft)]">Loading system health…</p> : systemHealthError ? <p role="alert" className="p-6 text-sm text-rose-700">{systemHealthError}<button type="button" onClick={() => void loadSystemHealth()} className="ml-2 underline">Retry</button></p> : <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-3">{Object.entries(systemHealth?.data || {}).map(([name, value]: [string, any]) => <article key={name} className="rounded-2xl border border-[var(--line)] p-4"><div className="flex items-center justify-between gap-3"><h3 className="font-semibold capitalize">{name.replace(/([A-Z])/g, " $1")}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${serviceStatusClass(value?.status)}`}>{value?.status || "unknown"}</span></div><div className="mt-3 space-y-1.5 text-xs text-[var(--ink-soft)]">{Object.entries(value || {}).filter(([key]) => key !== "status").map(([key, item]) => <p key={key}><span className="capitalize">{key.replace(/([A-Z])/g, " $1")}:</span> {typeof item === "object" ? JSON.stringify(item) : renderCell(item)}</p>)}</div></article>)}</div>}<div className="border-t border-[var(--line)] p-4 text-right"><button onClick={() => void loadSystemHealth()} className="text-sm font-semibold text-[var(--teal)]">Refresh health</button></div></Card>
          ) : activeSection === "API logs" ? (
            <PlatformRecordsPage title="API logs" subtitle="Recent API requests, response codes, and latency. Request bodies and credentials are never recorded." load={() => adminApi.platformApiLogs.list({ page: 1, limit: 100 })} columns={[{ label: "Time", key: "occurredAt" }, { label: "Method", key: "method" }, { label: "Path", key: "path" }, { label: "Status", key: "statusCode" }, { label: "Duration (ms)", key: "durationMs" }, { label: "IP", key: "ipAddress" }]} emptyMessage="No API requests have been logged yet." />
          ) : activeSection === "Audit & login activity" ? (
            <PlatformRecordsPage title="Audit & login activity" subtitle="Recent user actions and login sessions across workspaces." load={() => adminApi.platformAuditActivity.list(150)} columns={[{ label: "Time", key: "occurredAt" }, { label: "Type", key: "type" }, { label: "User", key: "user.name" }, { label: "Email", key: "user.email" }, { label: "Action", key: "action" }, { label: "Module", key: "module" }]} emptyMessage="No audit or login activity is available." />
          ) : activeSection === "Sessions & suspicious activity" ? (
            <PlatformRecordsPage title="Sessions & suspicious activity" subtitle="Login sessions with stale and multi-session risk indicators." load={() => adminApi.platformSessions.list({ page: 1, limit: 100 })} columns={[{ label: "User", key: "name" }, { label: "Email", key: "email" }, { label: "Role", key: "role" }, { label: "Login", key: "loginTime" }, { label: "Last active", key: "lastHeartbeat" }, { label: "Status", key: "status" }, { label: "Suspicious", key: "suspiciousReason" }]} emptyMessage="No sessions are available." />
          ) : activeSection === "Platform admins & permissions" ? (
            <PlatformAdminsPage />
          ) : activeSection === "SaaS, customer & usage analytics" ? (
            <PlatformAnalyticsPage />
          ) : activeSection === "CRM, revenue & growth analytics" ? (
            <PlatformAnalyticsPage crm />
          ) : activeSection === "Support & contact enquiries" ? (
            <PlatformSupportPage />
          ) : activeSection === "Feature flags & limits" ? (
            <PlatformFeatureSettingsPage />
          ) : ["Active customers", "Inactive customers", "Suspended / churned"].includes(activeSection) ? (
            <SignupDirectory
              title={activeSection}
              subtitle={activeSection === "Active customers" ? "Workspaces with recent sign-in and an active subscription or trial" : activeSection === "Inactive customers" ? "Active workspaces without recent sign-in or current paid billing" : "Suspended workspaces and expired subscriptions"}
              mode="customers"
              response={customerDirectory}
              loading={customerDirectoryLoading}
              error={customerDirectoryError}
              onRetry={() => void loadCustomerDirectory()}
              onPageChange={setCustomerDirectoryPage}
            />
          ) : (
            <Card>
              <CardHeader title={activeSection} subtitle="Platform-wide view for the SaaS owner." />
              <DataUnavailable className="min-h-64" />
            </Card>
          )}

          <footer className="flex flex-col gap-1 border-t border-[var(--line)] pt-5 text-xs text-[var(--ink-soft)] sm:flex-row sm:justify-between">
            <span>SOZO CRM · Platform control center</span>
            <span>Metrics appear when authorized platform APIs are connected.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
