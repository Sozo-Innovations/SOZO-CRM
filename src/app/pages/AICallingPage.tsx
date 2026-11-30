import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  CreditCard,
  BarChart3,
  FileText,
  Loader2,
  MessageSquareText,
  Play,
  PhoneCall,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  WalletCards,
  X,
} from "lucide-react";
import { aiCallingApi, leadApi } from "../../lib/api";

type VoiceProfile = { id: string; name: string; voiceName: string; language: string; scriptVariable: string; leadNameVariable: string };
type LeadOption = { _id: string; name: string; phone: string; gxId?: string; status?: string; interestCountry?: string; source?: string };
type LeadCallRecord = {
  _id: string; leadId: any; profileName: string; voiceName: string; status: string; scheduledAt?: string | null;
  attemptedAt?: string | null; completedAt?: string | null; durationSeconds?: number; summary?: string; transcript?: string;
  outcome?: string; leadStatusAfterCall?: string; failureReason?: string; createdAt: string; callMode?: string;
  recordingUrl?: string; chargedPaise?: number; recommendedNextStep?: string; insights?: any; extractedDetails?: Record<string, any>;
};
type PageSettings = {
  connected: boolean;
  profiles: VoiceProfile[];
  planAllowed: boolean;
  plan: string;
  setup?: any;
  wallet?: { balancePaise: number; totalFundedPaise: number; totalUsagePaise: number };
  walletTransactions?: any[];
  rate?: { agentMinutePaise: number; telephonyPulsePaise: number; phoneNumberMonthlyPaise: number; currency: string };
};
type CallingSetupDraft = {
  businessNature: string;
  conversationStyle: string;
  providerName: "managed" | "external";
  phoneNumber: string;
  numberReady: boolean;
  profileId: string;
  monthlyBudget: number;
};

const initialSetup: CallingSetupDraft = {
  businessNature: "",
  conversationStyle: "",
  providerName: "managed",
  phoneNumber: "",
  numberReady: false,
  profileId: "",
  monthlyBudget: 1000,
};
const topupOptions = [500, 1000, 2500];
const budgetOptions = [500, 1000, 2500, 5000, 10000];
const voiceDemoLocales: Record<string, string> = {
  English: "en-IN", Hindi: "hi-IN", Tamil: "ta-IN", Telugu: "te-IN", Kannada: "kn-IN",
  Bengali: "bn-IN", Marathi: "mr-IN", Gujarati: "gu-IN", Malayalam: "ml-IN", Punjabi: "pa-IN",
  Odia: "or-IN", Assamese: "as-IN",
};
const localDateTimeInput = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

const aiStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-ai {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    --amber: #F2B544;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-ai .gx-display { font-family: 'Fraunces', Georgia, serif; letter-spacing: -0.02em; }
  .gx-ai :focus-visible { outline: 3px solid var(--teal); outline-offset: 2px; border-radius: 10px; }
`;

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-sm text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

const rupees = (paise: number, digits = 2) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: digits })}`;

const inr = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

/* ---------- Small building blocks ---------- */

function Banner({ tone, icon: Icon, children, onDismiss }: { tone: "error" | "success" | "warning" | "info"; icon: typeof AlertCircle; children: ReactNode; onDismiss?: () => void }) {
  const tones = {
    error: "border-rose-200 bg-rose-50 text-rose-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    info: "border-sky-200 bg-sky-50 text-sky-900",
  };
  return (
    <motion.div
      role={tone === "error" ? "alert" : "status"}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.25 }}
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm leading-6 ${tones[tone]}`}
    >
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full opacity-70 transition hover:opacity-100">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

function StepIndicator({ current, steps }: { current: number; steps: { label: string; icon: typeof WalletCards }[] }) {
  return (
    <ol className="grid grid-cols-3 gap-3" aria-label="Setup progress">
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={step.label} aria-current={active ? "step" : undefined} className="space-y-2">
            <div className={`h-1.5 rounded-full transition-colors duration-500 ${done || active ? "bg-[var(--teal)]" : "bg-[var(--line)]"}`} />
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${done ? "bg-[var(--teal)] text-white" : active ? "bg-[var(--ink)] text-white" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>
                {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
              </span>
              <span className={`truncate text-xs font-semibold sm:text-sm ${active ? "text-[var(--ink)]" : "text-[var(--ink-soft)]"}`}>{step.label}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-[var(--line)] bg-white p-5 shadow-[0_1px_0_rgba(20,33,61,0.03)] sm:p-7 ${className}`}>{children}</section>;
}

/* ---------- Page ---------- */

export function AICallingPage() {
  const reduce = useReducedMotion();
  const [settings, setSettings] = useState<PageSettings | null>(null);
  const [setupDraft, setSetupDraft] = useState<CallingSetupDraft>(initialSetup);
  const [setupStep, setSetupStep] = useState(0);
  const [selectedTopup, setSelectedTopup] = useState(1000);
  const [walletBusy, setWalletBusy] = useState(false);
  const [setupSaving, setSetupSaving] = useState(false);
  const profiles = settings?.profiles || [];
  const [leads, setLeads] = useState<LeadOption[]>([]);
  const [callRecords, setCallRecords] = useState<LeadCallRecord[]>([]);
  const [profileId, setProfileId] = useState("");
  const [script, setScript] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [waitlistJoined, setWaitlistJoined] = useState(false);
  const [waitlistBusy, setWaitlistBusy] = useState(false);
  const [waitlistEmailSent, setWaitlistEmailSent] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewingVoiceId, setPreviewingVoiceId] = useState("");
  const [voicePreviewMessage, setVoicePreviewMessage] = useState("");
  const [leadAction, setLeadAction] = useState<{ lead: LeadOption; mode: "call" | "schedule" } | null>(null);
  const [leadActionConsent, setLeadActionConsent] = useState(false);
  const [leadActionScript, setLeadActionScript] = useState("");
  const [leadActionScheduleAt, setLeadActionScheduleAt] = useState("");
  const [leadActionBusy, setLeadActionBusy] = useState(false);
  const [activeCallRecord, setActiveCallRecord] = useState<LeadCallRecord | null>(null);
  const [callSearch, setCallSearch] = useState("");
  const [callPeriod, setCallPeriod] = useState("all");
  const [callModeFilter, setCallModeFilter] = useState("all");
  const [callOutcomeFilter, setCallOutcomeFilter] = useState("all");
  const [callSort, setCallSort] = useState("time");
  const isAdmin = localStorage.getItem("userRole") === "ADMIN";

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [settingsResponse, leadResponse, callsResponse]: any[] = await Promise.all([
        aiCallingApi.getSettings(),
        leadApi.getLeads(),
        aiCallingApi.listCalls(),
      ]);
      const nextSettings = settingsResponse.data || settingsResponse;
      setSettings(nextSettings);
      setProfileId((current) => current || nextSettings.profiles?.[0]?.id || "");
      if (nextSettings.setup) {
        setSetupDraft({ ...initialSetup, ...nextSettings.setup, providerName: nextSettings.setup.providerName === "external" ? "external" : "managed" });
        setProfileId(nextSettings.setup.profileId || nextSettings.profiles?.[0]?.id || "");
        setSetupStep(nextSettings.setup.savedAt || nextSettings.setup.completedAt ? 3 : nextSettings.setup.numberReady ? 2 : 1);
      } else if (nextSettings.profiles?.[0]) {
        setSetupDraft((current) => ({ ...current, profileId: current.profileId || nextSettings.profiles[0].id }));
      }
      const rawLeads = leadResponse.data?.leads || leadResponse.leads || leadResponse.data || [];
      setLeads(
        Array.isArray(rawLeads)
          ? rawLeads.map((lead: any) => ({
              _id: String(lead._id || lead.id),
              name: lead.name || "Unnamed lead",
              phone: lead.phone || "",
              gxId: lead.gxId,
              status: lead.status,
              interestCountry: lead.interestCountry || lead.country,
              source: lead.source || lead.leadSource,
            }))
          : [],
      );
      const rawCalls = callsResponse.data || callsResponse;
      setCallRecords(Array.isArray(rawCalls) ? rawCalls : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load the AI calling workspace.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    aiCallingApi.getWaitlistStatus().then((response: any) => {
      const data = response.data || response;
      if (!active) return;
      setWaitlistJoined(Boolean(data.joined));
      setWaitlistEmailSent(Boolean(data.confirmationSent));
    }).catch((statusError) => {
      if (active) setError(statusError instanceof Error ? statusError.message : "Could not load your waitlist status.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const joinAICallingWaitlist = async () => {
    setWaitlistBusy(true);
    setError("");
    try {
      const response: any = await aiCallingApi.joinWaitlist();
      const data = response.data || response;
      setWaitlistJoined(true);
      setWaitlistEmailSent(Boolean(data.confirmationSent));
      setNotice(data.confirmationSent
        ? "Thank you for showing interest in our CRM. We sent a confirmation to your registered email and will update you as soon as AI Calling launches."
        : "You’re on the waitlist. We could not send the email confirmation yet; please ask your admin to connect email in Settings.");
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Could not add you to the AI Calling waitlist.");
    } finally {
      setWaitlistBusy(false);
    }
  };

  const filteredLeads = useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads.filter((lead) => !query || `${lead.name} ${lead.phone} ${lead.gxId || ""} ${lead.interestCountry || ""}`.toLowerCase().includes(query));
  }, [leads, search]);

  const filteredCalls = useMemo(() => {
    const query = callSearch.trim().toLowerCase();
    const cutoff = callPeriod === "today" ? new Date().setHours(0, 0, 0, 0)
      : callPeriod === "7d" ? Date.now() - 7 * 86400000
      : callPeriod === "30d" ? Date.now() - 30 * 86400000 : 0;
    const result = callRecords.filter((record) => {
      const leadId = typeof record.leadId === "string" ? record.leadId : record.leadId?._id;
      const lead = leads.find((item) => item._id === leadId) || (typeof record.leadId === "object" ? record.leadId : null);
      const when = new Date(record.scheduledAt || record.attemptedAt || record.createdAt).getTime();
      const mode = record.callMode || (record.scheduledAt ? "scheduled" : "instant");
      const outcome = String(record.outcome || record.status).toLowerCase().replaceAll("_", " ");
      return (!query || `${lead?.name || ""} ${lead?.phone || ""} ${record.profileName || ""} ${record.summary || ""}`.toLowerCase().includes(query))
        && (!cutoff || when >= cutoff)
        && (callModeFilter === "all" || mode === callModeFilter)
        && (callOutcomeFilter === "all" || outcome.includes(callOutcomeFilter.replaceAll("_", " ")));
    });
    return result.sort((a, b) => {
      if (callSort === "duration") return (b.durationSeconds || 0) - (a.durationSeconds || 0);
      if (callSort === "outcome") return String(a.outcome || a.status).localeCompare(String(b.outcome || b.status));
      if (callSort === "contact") return String(a.leadId?.name || "").localeCompare(String(b.leadId?.name || ""));
      if (callSort === "credits") return (b.chargedPaise || 0) - (a.chargedPaise || 0);
      return new Date(b.attemptedAt || b.scheduledAt || b.createdAt).getTime() - new Date(a.attemptedAt || a.scheduledAt || a.createdAt).getTime();
    });
  }, [callRecords, callSearch, callPeriod, callModeFilter, callOutcomeFilter, callSort, leads]);
  const qualifiedCalls = callRecords.filter((record) => /qualified|interested|ready/i.test(record.outcome || "")).length;
  const callRupees = settings?.wallet?.totalUsagePaise || callRecords.reduce((total, record) => total + (record.chargedPaise || 0), 0);

  const selectedProfile = profiles.find((profile) => profile.id === profileId);
  const setupPreviewProfile = profiles.find((profile) => profile.id === setupDraft.profileId);
  const agentMinuteRupees = (settings?.rate?.agentMinutePaise || 800) / 100;
  const telephonyPulseRupees = (settings?.rate?.telephonyPulsePaise ?? 25) / 100;
  const balancePaise = settings?.wallet?.balancePaise || 0;
  const setupComplete = Boolean(settings?.setup?.savedAt || settings?.setup?.completedAt);

  const stopVoicePreview = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setPreviewingVoiceId("");
  };

  const playVoicePreview = (profile?: VoiceProfile) => {
    if (!profile) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setVoicePreviewMessage("Voice preview is not available in this browser.");
      return;
    }
    if (previewingVoiceId === profile.id) {
      stopVoicePreview();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance("Hello! You recently asked us about studying abroad. Is now a good time for a quick conversation?");
    utterance.lang = voiceDemoLocales[profile.language] || "en-IN";
    const availableVoices = window.speechSynthesis.getVoices();
    const languagePrefix = utterance.lang.split("-")[0].toLowerCase();
    utterance.voice = availableVoices.find((voice) => voice.lang.toLowerCase().startsWith(languagePrefix)) || null;
    utterance.onstart = () => { setPreviewingVoiceId(profile.id); setVoicePreviewMessage(""); };
    utterance.onend = () => setPreviewingVoiceId("");
    utterance.onerror = () => { setPreviewingVoiceId(""); setVoicePreviewMessage("Could not play the voice sample. Check your device audio settings and try again."); };
    setPreviewingVoiceId(profile.id);
    setVoicePreviewMessage("");
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => () => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  const openLeadAction = (lead: LeadOption, mode: "call" | "schedule") => {
    setError("");
    setLeadAction({ lead, mode });
    setLeadActionConsent(false);
    setLeadActionScript(script.trim() || "Follow up on the lead’s study abroad enquiry, understand their plans, and offer a counsellor callback.");
    setLeadActionScheduleAt(localDateTimeInput(new Date(Date.now() + 15 * 60 * 1000)));
  };

  const submitLeadAction = async () => {
    if (!leadAction || !leadActionConsent || !profileId || leadActionScript.trim().length < 10) return;
    if (leadAction.mode === "schedule" && (!leadActionScheduleAt || new Date(leadActionScheduleAt).getTime() < Date.now() + 2 * 60 * 1000)) {
      setError("Choose a call time at least two minutes from now.");
      return;
    }
    setLeadActionBusy(true);
    setError("");
    try {
      const result: any = leadAction.mode === "call"
        ? await aiCallingApi.callLead(leadAction.lead._id, { profileId, script: leadActionScript.trim(), consentConfirmed: true })
        : await aiCallingApi.scheduleLeadCall({ leadId: leadAction.lead._id, profileId, script: leadActionScript.trim(), scheduledAt: new Date(leadActionScheduleAt).toISOString(), consentConfirmed: true });
      const saved = result.data || result;
      setCallRecords((current) => [
        { ...saved, leadId: { _id: leadAction.lead._id, name: leadAction.lead.name, phone: leadAction.lead.phone, gxId: leadAction.lead.gxId }, createdAt: saved.createdAt || new Date().toISOString() },
        ...current.filter((record) => record._id !== saved._id),
      ]);
      setNotice(leadAction.mode === "call" ? `AI call queued for ${leadAction.lead.name}.` : `AI call scheduled for ${leadAction.lead.name}.`);
      setLeadAction(null);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Could not process this AI call.");
    } finally {
      setLeadActionBusy(false);
    }
  };

  const addWalletFunds = async (amount: number) => {
    setWalletBusy(true);
    setError("");
    try {
      const orderResponse: any = await aiCallingApi.createWalletOrder(amount);
      const order = orderResponse.data || orderResponse;
      if (!order.razorpayKeyId || !order.orderId) throw new Error("Razorpay checkout is not configured for calling wallet top-ups.");
      if (!(await loadRazorpay())) throw new Error("Razorpay checkout could not load. Check your connection and try again.");
      const checkout = new (window as any).Razorpay({
        key: order.razorpayKeyId,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "SOZO CRM",
        description: "AI calling wallet top-up",
        order_id: order.orderId,
        prefill: order.prefill || {},
        theme: { color: "#0F766E" },
        handler: async (paymentResponse: any) => {
          try {
            await aiCallingApi.verifyWalletPayment({
              razorpayOrderId: paymentResponse.razorpay_order_id,
              razorpayPaymentId: paymentResponse.razorpay_payment_id,
              razorpaySignature: paymentResponse.razorpay_signature,
            });
            setNotice(`${inr(amount)} added to your calling wallet.`);
            await loadPage();
            setSetupStep((step) => (step === 0 ? 1 : step));
          } catch (paymentError) {
            setError(paymentError instanceof Error ? paymentError.message : "Payment could not be verified.");
          } finally {
            setWalletBusy(false);
          }
        },
        modal: { ondismiss: () => setWalletBusy(false) },
      });
      checkout.on("payment.failed", (failure: any) => {
        setError(failure?.error?.description || "The wallet payment failed. Please try again.");
        setWalletBusy(false);
      });
      checkout.open();
    } catch (topupError) {
      setError(topupError instanceof Error ? topupError.message : "Could not start the wallet top-up.");
      setWalletBusy(false);
    }
  };

  const saveCallingSetup = async () => {
    setSetupSaving(true);
    setError("");
    setNotice("");
    try {
      const response: any = await aiCallingApi.saveSetup(setupDraft);
      const saved = response.data || response;
      setSettings((current: any) => (current ? { ...current, setup: saved } : current));
      setProfileId(setupDraft.profileId);
      setSetupStep(3);
      setNotice("Your AI calling setup is saved. Choose a lead to call now or schedule a call.");
    } catch (setupError) {
      setError(setupError instanceof Error ? setupError.message : "Could not save your calling setup.");
    } finally {
      setSetupSaving(false);
    }
  };

  const fade = reduce ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } };

  /* ----- Setup wizard ----- */

  const setupSteps = [
    { label: "Add funds", icon: WalletCards },
    { label: "Calling number", icon: PhoneCall },
    { label: "Voice and goals", icon: Volume2 },
  ];

  const renderSetup = () => (
    <motion.div {...fade} className="mx-auto max-w-5xl space-y-6">
      {!settings?.planAllowed && (
        <Banner tone="warning" icon={AlertCircle}>
          AI calling needs an active <strong>AI Telecaller</strong> subscription. Current plan: {settings?.plan || "unknown"}.{" "}
          <Link to="/settings?tab=billing" className="font-semibold underline underline-offset-4">View subscription</Link>
        </Banner>
      )}

      <Card className="sm:p-9">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--teal)]">First-time setup</p>
            <h2 className="gx-display mt-2 text-3xl font-medium">Get your AI caller ready</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--ink-soft)]">Three quick steps. You can change these later from this page.</p>
          </div>
          <span className="rounded-full bg-[var(--paper)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-soft)]">Step {Math.min(setupStep + 1, 3)} of 3</span>
        </div>

        <div className="mt-8">
          <StepIndicator current={setupStep} steps={setupSteps} />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={setupStep}
            initial={reduce ? false : { opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -18 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {setupStep === 0 && (
              <div className="mt-9 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
                <div>
                  <div className="flex items-center gap-2 text-[var(--teal)]">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    <h3 className="gx-display text-2xl font-medium text-[var(--ink)]">How AI calling works</h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
                    You describe your consultancy and how the AI should speak. Then you pick opted-in leads from your CRM, and SOZO places the calls for you.
                  </p>
                  <ol className="mt-6 space-y-4">
                    {[
                      { title: "Add calling funds", text: "Pay securely with Razorpay. The wallet belongs to your consultancy." },
                      { title: "Connect a phone number", text: "Use a SOZO-managed number, or connect a supported provider." },
                      { title: "Shape the AI's voice", text: "Tell it what you offer and how it should sound." },
                      { title: "Choose leads and call", text: "Place an AI call now or schedule it for later." },
                    ].map((item, index) => (
                      <li key={item.title} className="flex gap-4">
                        <span className="gx-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--teal-tint)] text-sm font-semibold text-[var(--teal)]">{index + 1}</span>
                        <div>
                          <p className="text-sm font-semibold">{item.title}</p>
                          <p className="mt-0.5 text-sm leading-5 text-[var(--ink-soft)]">{item.text}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="rounded-3xl bg-[var(--ink)] p-6 text-white">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white/70">Calling wallet balance</p>
                    <WalletCards className="h-5 w-5 text-white/60" aria-hidden="true" />
                  </div>
                  <p className="gx-display mt-3 text-4xl font-medium tabular-nums">{rupees(balancePaise)}</p>

                  <div className="mt-6 rounded-2xl bg-white/[0.06] p-4 text-sm">
                    <p className="font-semibold">Usage pricing</p>
                    <p className="mt-2 flex items-baseline justify-between gap-3">
                      <span className="text-white/70">AI minute</span>
                      <span className="font-semibold tabular-nums">₹{agentMinuteRupees.toFixed(2)}</span>
                    </p>
                    <p className="mt-1.5 flex items-baseline justify-between gap-3">
                      <span className="text-white/70">Telephony (per 30 s)</span>
                      <span className="font-semibold tabular-nums">₹{telephonyPulseRupees.toFixed(2)}</span>
                    </p>
                    <p className="mt-3 text-xs leading-5 text-white/60">
                      Each started AI minute is rounded up. Number rental and GST are billed separately where they apply.
                    </p>
                  </div>

                  <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-white/60">Top up</p>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {topupOptions.map((amount) => {
                      const isSelected = selectedTopup === amount;
                      return (
                        <button
                          key={amount}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => setSelectedTopup(amount)}
                          className={`relative rounded-xl px-2 py-3 text-center transition ${isSelected ? "text-[var(--ink)]" : "bg-white/[0.06] text-white hover:bg-white/10"}`}
                        >
                          {isSelected && (
                            <motion.span
                              layoutId="topup-pick"
                              className="absolute inset-0 rounded-xl bg-white"
                              transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                            />
                          )}
                          <span className="relative block text-sm font-bold">{inr(amount)}</span>
                          <span className="relative mt-0.5 block text-[10px] opacity-70">~{Math.floor(amount / agentMinuteRupees)} min</span>
                        </button>
                      );
                    })}
                  </div>

                  {isAdmin ? (
                    <div className="mt-5 space-y-2">
                      <button
                        type="button"
                        disabled={walletBusy || !settings?.planAllowed}
                        onClick={() => void addWalletFunds(selectedTopup)}
                        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {walletBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CreditCard className="h-4 w-4" aria-hidden="true" />}
                        {walletBusy ? "Opening secure checkout…" : `Add ${inr(selectedTopup)} with Razorpay`}
                      </button>
                      {balancePaise > 0 && (
                        <button type="button" onClick={() => setSetupStep(1)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white/80 transition hover:text-white">
                          Continue with current balance <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-5 rounded-xl bg-white/[0.06] p-3 text-xs leading-5 text-white/70">Ask your consultancy admin to add funds to this wallet.</p>
                  )}
                </div>
              </div>
            )}

            {setupStep === 1 && (
              <div className="mt-9 max-w-2xl">
                <div className="flex items-center gap-2 text-[var(--teal)]">
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  <h3 className="gx-display text-2xl font-medium text-[var(--ink)]">Connect your calling number</h3>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                  Calls go out from a phone number. Use a SOZO-managed number, or connect one from a supported provider.
                </p>

                <div role="radiogroup" aria-label="Calling provider" className="mt-6 grid gap-3 sm:grid-cols-2">
                  {[
                    { id: "managed" as const, title: "SOZO-managed", text: "Your platform admin assigns a number to this workspace.", icon: Building2 },
                    { id: "external" as const, title: "My provider", text: "Use a number from your own supported phone provider.", icon: MessageSquareText },
                  ].map((option) => {
                    const isSelected = setupDraft.providerName === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSetupDraft((draft) => ({ ...draft, providerName: option.id }))}
                        className={`group relative rounded-2xl border p-5 text-left transition ${isSelected ? "border-[var(--teal)] bg-[var(--teal-tint)]/50" : "border-[var(--line)] hover:border-[var(--ink)]/30"}`}
                      >
                        <span className="flex items-start justify-between gap-3">
                          <option.icon className={`h-5 w-5 ${isSelected ? "text-[var(--teal)]" : "text-[var(--ink-soft)]"}`} aria-hidden="true" />
                          <span className={`flex h-5 w-5 items-center justify-center rounded-full border-2 transition ${isSelected ? "border-[var(--teal)] bg-[var(--teal)]" : "border-[var(--line)]"}`}>
                            {isSelected && <Check className="h-3 w-3 text-white" aria-hidden="true" />}
                          </span>
                        </span>
                        <span className="mt-4 block text-sm font-semibold">{option.title}</span>
                        <span className="mt-1 block text-xs leading-5 text-[var(--ink-soft)]">{option.text}</span>
                      </button>
                    );
                  })}
                </div>

                <label className="mt-6 block text-sm font-semibold">
                  Calling number <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                  <input className={fieldClass} value={setupDraft.phoneNumber} onChange={(event) => setSetupDraft({ ...setupDraft, phoneNumber: event.target.value })} placeholder="+91 98765 43210" />
                </label>

                <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border border-[var(--line)] p-4 transition hover:border-[var(--ink)]/30">
                  <input type="checkbox" className="peer sr-only" checked={setupDraft.numberReady} onChange={(event) => setSetupDraft({ ...setupDraft, numberReady: event.target.checked })} />
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 border-[var(--line)] transition peer-checked:border-[var(--teal)] peer-checked:bg-[var(--teal)] peer-focus-visible:ring-4 peer-focus-visible:ring-[var(--teal)]/20">
                    {setupDraft.numberReady && <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">My number or provider is connected</span>
                    <span className="mt-1 block text-xs leading-5 text-[var(--ink-soft)]">Your platform owner may need to attach the provider and call-result webhook to your campaign.</span>
                  </span>
                </label>

                <div className="mt-8 flex items-center justify-between">
                  <button type="button" onClick={() => setSetupStep(0)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)]">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
                  </button>
                  <button type="button" disabled={!setupDraft.numberReady} onClick={() => setSetupStep(2)} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-40">
                    Choose voice <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {setupStep === 2 && (
              <div className="mt-9 max-w-3xl">
                <div className="flex items-center gap-2 text-[var(--teal)]">
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                  <h3 className="gx-display text-2xl font-medium text-[var(--ink)]">Shape your AI caller</h3>
                </div>
                <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                  Choose a voice, then tell the AI what you do and how it should speak on each call.
                </p>

                <label className="mt-6 block text-sm font-semibold">
                  AI voice
                  <select className={fieldClass} value={setupDraft.profileId} onChange={(event) => { stopVoicePreview(); setSetupDraft({ ...setupDraft, profileId: event.target.value }); }} required>
                    <option value="">Choose an assigned voice</option>
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>{profile.name} · {profile.voiceName} · {profile.language}</option>
                    ))}
                  </select>
                </label>
                {setupPreviewProfile && (
                  <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--teal)]"><Volume2 className="h-5 w-5" aria-hidden="true" /></span>
                        <div><p className="text-sm font-semibold">Preview {setupPreviewProfile.name}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{setupPreviewProfile.voiceName} · {setupPreviewProfile.language}</p></div>
                      </div>
                      <button type="button" onClick={() => playVoicePreview(setupPreviewProfile)} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold transition hover:border-[var(--teal)] hover:text-[var(--teal)]">
                        {previewingVoiceId === setupPreviewProfile.id ? <Square className="h-4 w-4 fill-current" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                        {previewingVoiceId === setupPreviewProfile.id ? "Stop sample" : "Play voice sample"}
                      </button>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-[var(--ink-soft)]">Device voice preview only. Your outbound AI voice may sound different.</p>
                  </div>
                )}
                {voicePreviewMessage && <p role="status" className="mt-2 text-xs text-amber-800">{voicePreviewMessage}</p>}
                {!profiles.length && <p className="mt-2 text-xs text-amber-800">No voice has been assigned yet. Ask your platform administrator to assign one.</p>}

                <label className="mt-6 block text-sm font-semibold">
                  What does your consultancy do?
                  <textarea className={`${fieldClass} min-h-28 resize-y`} value={setupDraft.businessNature} onChange={(event) => setSetupDraft({ ...setupDraft, businessNature: event.target.value })} maxLength={500} placeholder="We help students choose universities and prepare applications for study abroad." />
                  <Counter value={setupDraft.businessNature.length} max={500} min={10} />
                </label>

                <label className="mt-6 block text-sm font-semibold">
                  How should the AI talk to your leads?
                  <textarea className={`${fieldClass} min-h-32 resize-y`} value={setupDraft.conversationStyle} onChange={(event) => setSetupDraft({ ...setupDraft, conversationStyle: event.target.value })} maxLength={1000} placeholder="Warm, clear, and professional. Ask one question at a time, don't promise admissions, and offer a counsellor callback." />
                  <Counter value={setupDraft.conversationStyle.length} max={1000} min={10} />
                </label>

                <label className="mt-6 block text-sm font-semibold">
                  Monthly budget target
                  <select className={fieldClass} value={setupDraft.monthlyBudget} onChange={(event) => setSetupDraft({ ...setupDraft, monthlyBudget: Number(event.target.value) })}>
                    {budgetOptions.map((amount) => (
                      <option key={amount} value={amount}>{inr(amount)} · about {Math.floor(amount / agentMinuteRupees)} AI minutes</option>
                    ))}
                  </select>
                </label>

                <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <button type="button" onClick={() => setSetupStep(1)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)]">
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back
                  </button>
                  <button
                    type="button"
                    disabled={setupSaving || setupDraft.businessNature.trim().length < 10 || setupDraft.conversationStyle.trim().length < 10}
                    onClick={() => void saveCallingSetup()}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {setupSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {setupSaving ? "Saving your setup…" : "Save and open dashboard"}
                    {!setupSaving && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                  </button>
                </div>
                <p className="mt-4 text-xs leading-5 text-[var(--ink-soft)]">You can save this setup and open your dashboard now. Calling will unlock when your plan, voice, phone number, and calling service are ready.</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </Card>
    </motion.div>
  );

  /* ----- Dashboard ----- */

  const renderDashboard = () => (
    <motion.div variants={{ show: { transition: { staggerChildren: reduce ? 0 : 0.07 } } }} initial={reduce ? false : "hidden"} animate="show" className="space-y-6">
      <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
        {!settings?.planAllowed && (
          <Banner tone="warning" icon={AlertCircle}>
            AI calling needs an active subscription. Current workspace plan: <strong>{settings?.plan || "unknown"}</strong>.
          </Banner>
        )}
      </motion.div>

      {/* Connection status */}
      <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
        <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="gx-display text-xl font-medium">SOZO calling service</h2>
              <p className="mt-1 text-sm leading-6 text-[var(--ink-soft)]">
                {settings?.setup?.phoneNumber ? `Calling from ${settings.setup.phoneNumber} · ` : ""}
                {settings?.setup?.providerName === "external" ? "Your connected provider" : "SOZO-managed calling"}
              </p>
            </div>
          </div>
          <span className={`inline-flex min-h-9 w-fit items-center gap-2 rounded-full px-3.5 text-xs font-semibold ${settings?.connected ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${settings?.connected ? "bg-emerald-500" : "bg-amber-500"}`} aria-hidden="true" />
            {settings?.connected ? "Connected" : "Not configured"}
          </span>
        </Card>
      </motion.div>

      {/* Wallet */}
      <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} className="grid gap-6 md:grid-cols-[0.85fr_1.15fr]">
        <div className="relative overflow-hidden rounded-3xl bg-[var(--ink)] p-6 text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[var(--teal)]/30 blur-3xl" />
          <div className="relative">
            <p className="flex items-center gap-2 text-sm font-medium text-white/70">
              <WalletCards className="h-4 w-4" aria-hidden="true" /> Calling wallet
            </p>
            <p className="gx-display mt-3 text-4xl font-medium tabular-nums">{rupees(balancePaise)}</p>
            <p className="mt-2 text-xs leading-5 text-white/60">₹{agentMinuteRupees.toFixed(2)} per AI minute · carrier charges may apply</p>

            {isAdmin ? (
              <div className="mt-6 flex flex-wrap gap-2">
                {topupOptions.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    disabled={walletBusy}
                    onClick={() => {
                      setSelectedTopup(amount);
                      void addWalletFunds(amount);
                    }}
                    className="min-h-10 rounded-xl bg-white/10 px-3.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:opacity-50"
                  >
                    Add {inr(amount)}
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-6 text-xs text-white/60">Ask your consultancy admin to top up this wallet.</p>
            )}
          </div>
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Recent activity</h2>
              <p className="mt-0.5 text-xs text-[var(--ink-soft)]">Top-ups and completed call usage</p>
            </div>
            <button type="button" onClick={() => void loadPage()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold transition hover:border-[var(--ink)]/40">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
            </button>
          </div>

          <ul className="mt-4 divide-y divide-[var(--line)]">
            {settings?.walletTransactions?.length ? (
              settings.walletTransactions.slice(0, 5).map((transaction: any) => {
                const isTopup = transaction.type === "topup";
                const Icon = isTopup ? ArrowDownRight : ArrowUpRight;
                return (
                  <li key={transaction._id} className="flex items-center gap-3 py-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${isTopup ? "bg-emerald-50 text-emerald-700" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{isTopup ? "Wallet top-up" : "AI call usage"}</p>
                      <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                        {new Date(transaction.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · <span className="capitalize">{transaction.status}</span>
                      </p>
                    </div>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${isTopup ? "text-emerald-700" : "text-[var(--ink)]"}`}>
                      {isTopup ? "+" : "−"}{rupees(transaction.amountPaise)}
                    </span>
                  </li>
                );
              })
            ) : (
              <li className="py-10 text-center text-sm text-[var(--ink-soft)]">No activity yet. Top-ups and calls will show up here.</li>
            )}
          </ul>
        </Card>
      </motion.div>

      {/* Call setup and lead table */}
      <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }} className="space-y-6">
        <Card>
          <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <h2 className="gx-display text-2xl font-medium">Call setup</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">Choose the AI voice and call goal used for calls you place or schedule.</p>
              <label className="mt-5 block text-sm font-semibold">Voice<select className={fieldClass} value={profileId} onChange={(event) => { stopVoicePreview(); setProfileId(event.target.value); }} required><option value="">Choose a configured voice</option>{profiles.map((profile) => <option key={profile.id} value={profile.id}>{profile.name} · {profile.voiceName}</option>)}</select></label>
              {selectedProfile && <div className="mt-3 rounded-xl bg-[var(--paper)] px-3 py-2.5"><div className="flex flex-wrap items-center justify-between gap-3"><p className="flex items-center gap-2 text-xs text-[var(--ink-soft)]"><Volume2 className="h-3.5 w-3.5 text-[var(--teal)]" aria-hidden="true" />{selectedProfile.voiceName} · {selectedProfile.language}</p><button type="button" onClick={() => playVoicePreview(selectedProfile)} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-[var(--line)] bg-white px-3 text-xs font-semibold transition hover:border-[var(--teal)] hover:text-[var(--teal)]">{previewingVoiceId === selectedProfile.id ? <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}{previewingVoiceId === selectedProfile.id ? "Stop sample" : "Preview voice"}</button></div><p className="mt-2 text-xs text-[var(--ink-soft)]">Device voice sample only; it does not place a call.</p></div>}
              {voicePreviewMessage && <p className="mt-2 text-xs text-amber-800" role="status">{voicePreviewMessage}</p>}
            </div>
            <div>
              <label className="block text-sm font-semibold">Call goal<textarea className={`${fieldClass} min-h-36 resize-y`} value={script} onChange={(event) => setScript(event.target.value)} minLength={10} maxLength={1400} placeholder="Example: Follow up on the study abroad enquiry, ask one question at a time, and offer a counsellor callback." /><Counter value={script.length} max={1400} min={10} /></label>
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><p>Only call leads who have agreed to be contacted. The saved business and speaking style are included with this goal.</p></div>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden p-0">
          <div className="border-b border-[var(--line)] p-5 sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="gx-display text-2xl font-medium">Leads</h2><p className="mt-1 text-sm text-[var(--ink-soft)]">Call a lead now or choose a time to schedule the AI call.</p></div><label className="relative block w-full sm:max-w-sm"><span className="sr-only">Search leads</span><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" /><input className="block w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone, ID, or country" /></label></div></div>
          <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Lead", "Phone", "Lead status", "Latest AI call", "Actions"].map((heading) => <th key={heading} scope="col" className="px-5 py-3 font-semibold sm:px-6">{heading}</th>)}</tr></thead><tbody className="divide-y divide-[var(--line)]">
            {filteredLeads.length ? filteredLeads.map((lead) => {
              const latestCall = callRecords.find((record) => (typeof record.leadId === "string" ? record.leadId : record.leadId?._id) === lead._id);
              const canCall = Boolean(settings?.connected && settings?.planAllowed && settings?.setup?.completedAt && profileId && script.trim().length >= 10);
              return <tr key={lead._id} className="transition-colors hover:bg-[var(--paper)]/60"><td className="px-5 py-4 sm:px-6"><p className="font-semibold">{lead.name}</p><p className="mt-0.5 font-mono text-[10px] text-[var(--ink-soft)]">{lead.gxId || ""}{lead.interestCountry ? ` · ${lead.interestCountry}` : ""}</p></td><td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)] sm:px-6">{lead.phone || "—"}</td><td className="px-5 py-4"><span className="rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-soft)]">{latestCall?.leadStatusAfterCall || lead.status || "Lead received"}</span></td><td className="px-5 py-4">{latestCall ? <div><span className="text-xs font-semibold capitalize">{latestCall.status.replaceAll("_", " ")}</span><p className="mt-0.5 text-xs text-[var(--ink-soft)]">{new Date(latestCall.scheduledAt || latestCall.attemptedAt || latestCall.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p></div> : <span className="text-xs text-[var(--ink-soft)]">No AI calls yet</span>}</td><td className="px-5 py-4 sm:px-6"><div className="flex items-center gap-2"><button type="button" onClick={() => openLeadAction(lead, "call")} disabled={!canCall || !lead.phone || leadActionBusy} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-[var(--teal)] px-3 text-xs font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-40"><PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />Call</button><button type="button" onClick={() => openLeadAction(lead, "schedule")} disabled={!canCall || !lead.phone || leadActionBusy} className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-white px-3 text-xs font-semibold transition hover:border-[var(--teal)] hover:text-[var(--teal)] disabled:cursor-not-allowed disabled:opacity-40"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />Schedule</button></div></td></tr>;
            }) : <tr><td colSpan={5} className="px-6 py-14 text-center text-sm text-[var(--ink-soft)]">No matching leads. <Link to="/leads" className="font-semibold text-[var(--teal)] underline underline-offset-4">Add a lead</Link></td></tr>}
          </tbody></table></div>
        </Card>
      </motion.div>

      {/* Per-lead call history and outcomes */}
      <motion.div variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { label: "Calls", value: callRecords.length.toLocaleString("en-IN"), foot: "All time", icon: PhoneCall },
            { label: "Qualified people", value: qualifiedCalls.toLocaleString("en-IN"), foot: "All time", icon: CheckCircle2 },
            { label: "Credits used", value: rupees(callRupees), foot: "All time", icon: CreditCard },
          ].map(({ label, value, foot, icon: Icon }) => <Card key={label} className="flex items-center justify-between"><div><p className="text-sm text-[var(--ink-soft)]">{label}</p><p className="gx-display mt-1 text-3xl font-medium tabular-nums">{value}</p><p className="mt-1 text-xs text-[var(--ink-soft)]">{foot}</p></div><span className="rounded-xl bg-[var(--teal-tint)] p-3 text-[var(--teal)]"><Icon className="h-5 w-5" aria-hidden="true" /></span></Card>)}
        </div>

        <Card className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row">
            <label className="relative min-w-0 flex-1"><span className="sr-only">Search calls</span><Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" /><input className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white pl-10 pr-4 text-sm outline-none focus:border-[var(--teal)]" value={callSearch} onChange={(event) => setCallSearch(event.target.value)} placeholder="Search contact, phone, voice, summary…" /></label>
            <select aria-label="Call date range" className="min-h-11 rounded-xl border border-[var(--line)] bg-white px-3 text-sm" value={callPeriod} onChange={(event) => setCallPeriod(event.target.value)}><option value="all">All time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select>
            <select aria-label="Call type" className="min-h-11 rounded-xl border border-[var(--line)] bg-white px-3 text-sm" value={callModeFilter} onChange={(event) => setCallModeFilter(event.target.value)}><option value="all">All call types</option><option value="instant">Instant</option><option value="scheduled">Scheduled</option><option value="bulk">Bulk</option></select>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] pb-4">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Outcome</span>
            {["all", "qualified", "interested", "callback", "no answer", "failed"].map((outcome) => <button type="button" key={outcome} onClick={() => setCallOutcomeFilter(outcome === "all" ? "all" : outcome.replace(" ", "_"))} className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition ${callOutcomeFilter === (outcome === "all" ? "all" : outcome.replace(" ", "_")) ? "border-[var(--teal)] bg-[var(--teal-tint)] text-[var(--teal)]" : "border-[var(--line)] hover:border-[var(--teal)]"}`}>{outcome === "all" ? "All outcomes" : outcome}</button>)}
            <label className="ml-auto flex items-center gap-2 text-xs font-semibold text-[var(--ink-soft)]">Sort<select className="min-h-9 rounded-lg border border-[var(--line)] bg-white px-2 text-xs text-[var(--ink)]" value={callSort} onChange={(event) => setCallSort(event.target.value)}><option value="time">Time</option><option value="duration">Talk time</option><option value="credits">Credits</option><option value="outcome">Outcome</option><option value="contact">Contact</option></select></label>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">All calls <span className="font-normal text-[var(--ink-soft)]">· {filteredCalls.length} calls</span></h2><p className="mt-1 text-xs text-[var(--ink-soft)]">Open a call to review its summary, transcript, and lead outcome.</p></div><button type="button" onClick={() => void loadPage()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-xs font-semibold transition hover:border-[var(--teal)]"><RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Refresh</button></div>
          <div className="overflow-x-auto -mx-2">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-y border-[var(--line)] bg-[var(--paper)] text-xs text-[var(--ink-soft)]"><tr>{["Contact", "Voice", "Outcome", "Talk time", "Credits", "When"].map((heading) => <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-[var(--line)]">
                {filteredCalls.map((record) => {
                  const leadId = typeof record.leadId === "string" ? record.leadId : record.leadId?._id;
                  const lead = leads.find((item) => item._id === leadId) || (typeof record.leadId === "object" ? record.leadId : null);
                  const outcome = record.outcome || (record.status === "no_answer" ? "No answer" : record.status.replaceAll("_", " "));
                  const tone = /qualified|interested/i.test(outcome) ? "bg-emerald-50 text-emerald-700" : /failed|no answer/i.test(outcome) ? "bg-rose-50 text-rose-700" : /scheduled/i.test(record.status) ? "bg-amber-50 text-amber-800" : "bg-[var(--teal-tint)] text-[var(--teal)]";
                  return <tr key={record._id} tabIndex={0} onClick={() => setActiveCallRecord(record)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setActiveCallRecord(record); } }} className="cursor-pointer transition hover:bg-[var(--paper)]/70 focus:bg-[var(--paper)]"><td className="px-4 py-4"><p className="font-semibold">{lead?.phone || lead?.name || "Unknown contact"}</p><p className="mt-0.5 max-w-[360px] truncate text-xs text-[var(--ink-soft)]">{record.summary || lead?.name || record.failureReason || "Open call details"}</p></td><td className="px-4 py-4"><p className="font-medium">{record.profileName || "SOZO AI"}</p><p className="mt-0.5 text-xs text-[var(--ink-soft)]">{record.voiceName || "AI voice"}</p></td><td className="px-4 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{outcome}</span></td><td className="whitespace-nowrap px-4 py-4 text-[var(--ink-soft)]">{record.durationSeconds ? `${Math.floor(record.durationSeconds / 60)}:${String(record.durationSeconds % 60).padStart(2, "0")}` : "—"}</td><td className="px-4 py-4 tabular-nums">{record.chargedPaise ? rupees(record.chargedPaise) : "—"}</td><td className="whitespace-nowrap px-4 py-4 text-xs text-[var(--ink-soft)]">{new Date(record.scheduledAt || record.attemptedAt || record.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td></tr>;
                })}
                {!filteredCalls.length && <tr><td colSpan={6} className="px-6 py-12 text-center text-sm text-[var(--ink-soft)]">{callRecords.length ? "No calls match these filters." : "No AI calls yet. Choose a lead above and call now or schedule a call."}</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      </motion.div>

    </motion.div>
  );

  return (
    <div className="gx-ai min-h-full bg-[var(--paper)] px-4 py-8 text-[var(--ink)] antialiased sm:px-6 lg:px-8">
      <style>{aiStyles}</style>

      <div className="mx-auto max-w-7xl space-y-6">
        <motion.header {...fade} className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-[var(--teal)]">SOZO AI Caller</p>
            <h1 className="gx-display mt-1.5 text-4xl font-medium">AI calling</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--ink-soft)]">
              A new way to follow up with leads is on its way.
            </p>
          </div>
          {setupComplete && (
            <Link to="/leads" className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold transition hover:border-[var(--teal)] sm:self-auto">
              <Plus className="h-4 w-4" aria-hidden="true" /> Manage leads
            </Link>
          )}
        </motion.header>

        <AnimatePresence>
          {error && (
            <Banner key="error" tone="error" icon={AlertCircle} onDismiss={() => setError("")}>
              {error}
            </Banner>
          )}
          {notice && (
            <Banner key="notice" tone="success" icon={CheckCircle2} onDismiss={() => setNotice("")}>
              {notice}
            </Banner>
          )}
        </AnimatePresence>

        {loading ? (
          <div role="status" aria-live="polite" className="space-y-6">
            <span className="sr-only">Loading your calling workspace…</span>
            <div className="h-40 animate-pulse rounded-3xl bg-white" />
            <div className="grid gap-6 md:grid-cols-2">
              <div className="h-56 animate-pulse rounded-3xl bg-white" />
              <div className="h-56 animate-pulse rounded-3xl bg-white" />
            </div>
          </div>
        ) : (
          <motion.div {...fade} className="mx-auto max-w-4xl py-4 sm:py-10">
            <Card className="relative overflow-hidden px-6 py-10 text-center sm:px-12 sm:py-16">
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[var(--teal)]/10 blur-3xl" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-[var(--amber)]/15 blur-3xl" />
              <div className="relative mx-auto max-w-2xl">
                <motion.span initial={reduce ? false : { opacity: 0, scale: 0.75 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45 }} className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--teal-tint)] text-[var(--teal)]"><Sparkles className="h-8 w-8" aria-hidden="true" /></motion.span>
                <p className="mt-7 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--teal)]">Coming soon</p>
                <h2 className="gx-display mt-3 text-3xl font-medium leading-tight sm:text-5xl">We’re working to bring you the best AI calling experience.</h2>
                <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-[var(--ink-soft)] sm:text-base">Join the early access waitlist. We’ll notify you at your registered email as soon as the service is ready to launch.</p>
                <div className="mx-auto mt-8 grid max-w-xl gap-3 text-left sm:grid-cols-3">
                  {["AI-powered lead follow-ups", "Call scheduling and summaries", "Built into your SOZO CRM"].map((item, index) => <motion.div key={item} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + index * 0.08 }} className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white/80 px-3 py-3 text-xs font-medium text-[var(--ink-soft)]"><CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--teal)]" aria-hidden="true" />{item}</motion.div>)}
                </div>
                <div className="mt-9">
                  {waitlistJoined ? <div className="mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-left text-sm leading-6 text-emerald-900"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /><div><p className="font-semibold">You’re on the waitlist</p><p className="mt-1">Thank you for showing interest in our CRM. We’ll update you as soon as AI Calling launches.{waitlistEmailSent && " A confirmation has been sent to your registered email."}</p></div></div> : <button type="button" onClick={() => void joinAICallingWaitlist()} disabled={waitlistBusy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-7 text-sm font-semibold text-white shadow-lg shadow-[var(--teal)]/15 transition hover:-translate-y-0.5 hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60">{waitlistBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}{waitlistBusy ? "Joining…" : "Join now"}</button>}
                </div>
              </div>
            </Card>
          </motion.div>
        )}

        {leadAction && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4" role="presentation">
            <button type="button" aria-label="Close call setup" onClick={() => !leadActionBusy && setLeadAction(null)} className="absolute inset-0 cursor-default bg-[var(--ink)]/55 backdrop-blur-sm" />
            <section role="dialog" aria-modal="true" aria-labelledby="lead-call-dialog-title" className="relative z-10 my-auto w-full max-w-xl rounded-3xl border border-[var(--line)] bg-white p-6 shadow-2xl sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div><p className="text-xs font-semibold uppercase tracking-wide text-[var(--teal)]">{leadAction.mode === "call" ? "Call now" : "Schedule a call"}</p><h2 id="lead-call-dialog-title" className="gx-display mt-1 text-2xl font-medium">{leadAction.lead.name}</h2><p className="mt-1 text-sm text-[var(--ink-soft)]">{leadAction.lead.phone}</p></div>
                <button type="button" aria-label="Close" disabled={leadActionBusy} onClick={() => setLeadAction(null)} className="rounded-lg p-2 text-[var(--ink-soft)] hover:bg-[var(--paper)]"><X className="h-5 w-5" aria-hidden="true" /></button>
              </div>
              <p className="mt-5 rounded-xl bg-[var(--paper)] p-3 text-sm text-[var(--ink-soft)]">Voice: <strong className="text-[var(--ink)]">{profiles.find((profile) => profile.id === profileId)?.name || "Choose a voice"}</strong></p>
              {leadAction.mode === "schedule" && <label className="mt-5 block text-sm font-semibold">Date and time<input type="datetime-local" min={localDateTimeInput(new Date(Date.now() + 2 * 60 * 1000))} value={leadActionScheduleAt} onChange={(event) => setLeadActionScheduleAt(event.target.value)} className={fieldClass} /><span className="mt-1 block text-xs font-normal text-[var(--ink-soft)]">Shown in your device’s local time.</span></label>}
              <label className="mt-5 block text-sm font-semibold">Call goal<textarea value={leadActionScript} onChange={(event) => setLeadActionScript(event.target.value)} minLength={10} maxLength={1400} className={`${fieldClass} min-h-28 resize-y`} /></label>
              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-5 text-amber-950"><input type="checkbox" checked={leadActionConsent} onChange={(event) => setLeadActionConsent(event.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--teal)]" /><span>I confirm this lead has agreed to receive an AI call at this number.</span></label>
              {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" disabled={leadActionBusy} onClick={() => setLeadAction(null)} className="min-h-11 rounded-xl border border-[var(--line)] px-5 text-sm font-semibold disabled:opacity-50">Cancel</button><button type="button" disabled={leadActionBusy || !leadActionConsent || leadActionScript.trim().length < 10 || (leadAction.mode === "schedule" && !leadActionScheduleAt)} onClick={() => void submitLeadAction()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{leadActionBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{leadActionBusy ? "Saving…" : leadAction.mode === "call" ? "Place AI call" : "Schedule AI call"}</button></div>
            </section>
          </div>
        )}

        <AnimatePresence>
          {activeCallRecord && (() => {
            const record = activeCallRecord;
            const leadId = typeof record.leadId === "string" ? record.leadId : record.leadId?._id;
            const lead = leads.find((item) => item._id === leadId) || (typeof record.leadId === "object" ? record.leadId : null);
            const callDate = new Date(record.scheduledAt || record.attemptedAt || record.createdAt);
            const summaryText = record.summary || (record.status === "scheduled" ? "This call is scheduled. The summary will appear here after it finishes." : record.status === "queued" || record.status === "processing" ? "This call is being processed. Its summary will appear here when the result arrives." : record.failureReason || "No call summary was returned.");
            const handleShareSummary = async () => {
              const text = `${lead?.name || lead?.phone || "Call"}\n${record.outcome || record.status}\n\n${summaryText}`;
              try {
                if (navigator.share) await navigator.share({ title: "AI call summary", text });
                else { await navigator.clipboard.writeText(text); setNotice("Call summary copied to clipboard."); }
              } catch { /* The user cancelled the native share sheet. */ }
            };
            const handleAddNote = async () => {
              if (!lead || !record.summary) return;
              try {
                await leadApi.updateLeadStatus(leadId, { status: lead.status || record.leadStatusAfterCall || "Contacted", notes: `AI call (${callDate.toLocaleString("en-IN")}): ${record.summary}` });
                setNotice("Call summary added to the lead notes.");
              } catch (noteError) {
                setError(noteError instanceof Error ? noteError.message : "Could not add the call summary to lead notes.");
              }
            };
            return <motion.div key="call-detail" className="fixed inset-0 z-[90]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <button type="button" aria-label="Close call details" onClick={() => setActiveCallRecord(null)} className="absolute inset-0 bg-[var(--ink)]/25 backdrop-blur-[1px]" />
              <motion.aside role="dialog" aria-modal="true" aria-labelledby="call-detail-title" initial={reduce ? false : { x: "100%" }} animate={{ x: 0 }} exit={reduce ? { opacity: 0 } : { x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 280 }} className="absolute inset-y-0 right-0 flex w-full max-w-[680px] flex-col border-l border-[var(--line)] bg-white shadow-2xl">
                <div className="border-b border-[var(--line)] px-5 py-5 sm:px-7">
                  <div className="flex items-start justify-between gap-4"><div className="flex min-w-0 items-start gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]"><PhoneCall className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0"><h2 id="call-detail-title" className="truncate text-lg font-semibold">{lead?.phone || lead?.name || "AI call"}</h2><p className="mt-0.5 text-sm text-[var(--ink-soft)]">{lead?.name ? `Call with ${lead.name}` : "Call details"}</p></div></div><button type="button" aria-label="Close" onClick={() => setActiveCallRecord(null)} className="rounded-xl p-2 text-[var(--ink-soft)] transition hover:bg-[var(--paper)]"><X className="h-5 w-5" aria-hidden="true" /></button></div>
                  <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-[var(--paper)] px-2.5 py-1 capitalize">{record.callMode || (record.scheduledAt ? "Scheduled" : "Instant")}</span><span className="rounded-full bg-[var(--paper)] px-2.5 py-1 capitalize">{record.status.replaceAll("_", " ")}</span><span className="rounded-full bg-[var(--teal-tint)] px-2.5 py-1 text-[var(--teal)]">{record.outcome || "Outcome pending"}</span>{record.chargedPaise ? <span className="rounded-full bg-[var(--paper)] px-2.5 py-1">{rupees(record.chargedPaise)}</span> : null}<span className="ml-auto text-[var(--ink-soft)]">{callDate.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}{record.durationSeconds ? ` · ${Math.floor(record.durationSeconds / 60)}:${String(record.durationSeconds % 60).padStart(2, "0")}` : ""}</span></div>
                </div>
                <div className="flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
                  {record.recordingUrl ? <audio controls preload="none" className="w-full" src={record.recordingUrl}>Audio playback is not supported by this browser.</audio> : <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)]/60 p-4 text-sm text-[var(--ink-soft)]">Call recording is not available for this call.</div>}
                  <div className="flex flex-wrap gap-2 text-sm"><span className="rounded-xl border border-[var(--line)] px-3 py-2">Voice <strong className="ml-1 text-[var(--ink)]">{record.profileName || "SOZO AI"}</strong></span>{record.voiceName && <span className="rounded-xl border border-[var(--line)] px-3 py-2">{record.voiceName}</span>}</div>
                  <section><h3 className="flex items-center gap-2 font-semibold"><MessageSquareText className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />Summary</h3><p className="mt-3 whitespace-pre-wrap rounded-2xl border border-[var(--line)] bg-[var(--paper)]/55 p-4 text-sm leading-6">{summaryText}</p></section>
                  {(record.insights?.talkRatio || record.recommendedNextStep) && <section className="rounded-2xl border border-[var(--line)] p-4"><h3 className="flex items-center gap-2 font-semibold"><BarChart3 className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />Call insights</h3>{record.insights?.talkRatio && <p className="mt-3 text-sm text-[var(--ink-soft)]">Talk ratio · {record.insights.talkRatio}</p>}{record.recommendedNextStep && <div className="mt-3 rounded-xl bg-[var(--paper)] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Recommended next step</p><p className="mt-1 text-sm">{record.recommendedNextStep}</p></div>}</section>}
                  {record.extractedDetails && Object.keys(record.extractedDetails).length > 0 && <section><h3 className="flex items-center gap-2 font-semibold"><FileText className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />Extracted details</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{Object.entries(record.extractedDetails).map(([key, value]) => <div key={key} className="rounded-xl border border-[var(--line)] p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">{key.replaceAll("_", " ")}</p><p className="mt-1 text-sm font-medium">{String(value || "Not provided")}</p></div>)}</div></section>}
                  <section><h3 className="font-semibold">Lead status after call</h3><p className="mt-2 inline-flex rounded-full bg-[var(--teal-tint)] px-3 py-1.5 text-sm font-semibold text-[var(--teal)]">{record.leadStatusAfterCall || "Pending call result"}</p></section>
                  {record.transcript && <details className="rounded-2xl border border-[var(--line)] p-4"><summary className="cursor-pointer text-sm font-semibold">View transcript</summary><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--ink-soft)]">{record.transcript}</p></details>}
                </div>
                <div className="flex flex-wrap justify-between gap-2 border-t border-[var(--line)] p-4 sm:px-7"><button type="button" disabled={!lead?.phone} onClick={() => { setActiveCallRecord(null); if (lead) openLeadAction(lead, "call"); }} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-sm font-semibold disabled:opacity-50"><PhoneCall className="h-4 w-4" aria-hidden="true" />Call back</button><button type="button" disabled={!lead || !record.summary} onClick={() => void handleAddNote()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--line)] px-3 text-sm font-semibold disabled:opacity-50"><FileText className="h-4 w-4" aria-hidden="true" />Add note</button><button type="button" onClick={() => void handleShareSummary()} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white"><ArrowRight className="h-4 w-4" aria-hidden="true" />Share summary</button></div>
              </motion.aside>
            </motion.div>;
          })()}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Counter({ value, max, min }: { value: number; max: number; min: number }) {
  const short = value > 0 && value < min;
  return (
    <span className={`mt-1.5 flex justify-between text-xs ${short ? "text-amber-700" : "text-[var(--ink-soft)]"}`}>
      <span>{short ? `Add ${min - value} more character${min - value === 1 ? "" : "s"}` : ""}</span>
      <span className="tabular-nums">{value}/{max}</span>
    </span>
  );
}
