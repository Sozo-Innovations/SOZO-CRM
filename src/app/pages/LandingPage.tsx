import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  CreditCard,
  FileCheck2,
  GraduationCap,
  LockKeyhole,
  MessagesSquare,
  Plane,
  Route,
  ShieldCheck,
  Sparkles,
  UsersRound,
  UserRoundSearch,
  X,
} from "lucide-react";
import { onboardingApi, workspaceSubscriptionApi } from "../../lib/api";

type PlanName = "Starter" | "Professional" | "AI Telecaller" | "Enterprise";
type OnboardingData = {
  name: string;
  organization: string;
  email: string;
  phone: string;
  teamSize: string;
  focus: string;
};
type OnboardingResult = {
  workspace: { name: string; shortCode: string; plan: string; requestedPlan?: string | null; slug?: string; url?: string };
  admin: { name: string; email: string; gxId: string; temporaryPassword: string };
};

const plans: { name: string; code: PlanName; price: string; note: string; description: string; users: string; features: string[]; featured?: boolean }[] = [
  { name: "Starter", code: "Starter", price: "₹9,999", note: "per month · GST not included", description: "The essentials for a small consultancy team.", users: "Up to 3 staff", features: ["Lead and student pipelines", "Tasks, follow-ups, and documents", "Core dashboard", "Connect your email and WhatsApp"] },
  { name: "Growth", code: "Professional", price: "₹19,999", note: "per month · GST not included", description: "More control and insight as your team grows.", users: "Up to 10 staff", features: ["Everything in Starter", "Counsellor and telecaller workflows", "Automation and advanced reports", "Team activity tracking", "Priority support"], featured: true },
  { name: "AI Telecaller", code: "AI Telecaller", price: "₹24,999", note: "per month · GST not included", description: "Scale lead follow-up with an AI calling assistant.", users: "Up to 10 staff", features: ["Everything in Growth", "AI lead follow-up and qualification calls", "Call summaries saved to the CRM", "Appointment booking and human handoff", "SOZO calling: ₹8 per connected minute + GST; managed telephony charges may apply"] },
  { name: "Custom Plan", code: "Enterprise", price: "Custom", note: "tailored to your consultancy", description: "A plan designed around your team and workflows.", users: "Custom user capacity", features: ["Tailored workflows and integrations", "Migration and onboarding plan", "Custom support terms", "Pricing agreed with your team"] },
];

const features = [
  { icon: UserRoundSearch, title: "Lead pipeline", text: "Keep every enquiry, owner, and next action in view." },
  { icon: GraduationCap, title: "Student journeys", text: "Bring applications, documents, and milestones together." },
  { icon: Plane, title: "Visa workflows", text: "Track visa steps and updates alongside each case." },
  { icon: MessagesSquare, title: "Team communication", text: "Keep conversations connected to the work." },
  { icon: CreditCard, title: "Payments and reports", text: "See requests, commissions, and progress in one place." },
  { icon: Route, title: "One shared workspace", text: "Give counsellors, agents, and leaders the views they need." },
];

const fieldClass = "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3.5 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";
const initialForm: OnboardingData = { name: "", organization: "", email: "", phone: "", teamSize: "", focus: "" };

function Reveal({ children, delay = 0, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function LandingPage() {
  const reduceMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const stepForm = useRef<HTMLFormElement>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(location.pathname === "/register");
  const [selectedPlan, setSelectedPlan] = useState<PlanName | null>(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<OnboardingData>(initialForm);
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [catalogPrices, setCatalogPrices] = useState<Record<string, number | null>>({});

  useEffect(() => {
    workspaceSubscriptionApi.getPublicPlans().then((response: any) => {
      const catalog = response.data || response;
      setCatalogPrices(Object.fromEntries(catalog.map((plan: { name: string; price: number | null }) => [plan.name, plan.price])));
    }).catch(() => undefined);
  }, []);

  const openOnboarding = (plan: PlanName | null = null) => {
    setIsOnboardingOpen(true);
    setSelectedPlan(plan);
    setStep(1);
    setForm(initialForm);
    setResult(null);
    setError("");
  };

  const closeOnboarding = () => {
    setIsOnboardingOpen(false);
    setSelectedPlan(null);
    setResult(null);
    setError("");
  };

  const updateForm = (key: keyof OnboardingData, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const createWorkspace = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response: any = await onboardingApi.createWorkspace({
        ...form,
        plan: selectedPlan || "",
      });
      setResult(response.data || response);
    } catch (requestError: any) {
      setError(requestError?.message || "We couldn't create your workspace. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const goToLogin = () => {
    if (!result) return;
    setIsOnboardingOpen(false);
    navigate(result.workspace.slug ? `/login?workspaceSlug=${encodeURIComponent(result.workspace.slug)}` : "/login", { state: { identifier: result.admin.gxId } });
  };

  const selectedPlanLabel = plans.find((plan) => plan.code === selectedPlan)?.name;
  const title = selectedPlanLabel ? `Start with ${selectedPlanLabel}` : "Start your free trial";
  const stepTitles = ["Your details", "Your workspace", "Review and create"];

  return (
    <div className="gx-root min-h-screen bg-white text-[var(--ink)] antialiased">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      <header className="fixed inset-x-0 top-0 z-40 border-b border-[var(--line)] bg-white/90 backdrop-blur-xl">
        <nav className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
          <a href="#top" className="gx-display flex items-center gap-2.5 text-xl font-semibold">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--teal)] text-sm font-bold text-white">S</span>
            SOZO CRM
          </a>
          <div className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm font-medium text-[var(--ink-soft)] transition hover:text-[var(--ink)]">Features</a>
            <a href="#pricing" className="text-sm font-medium text-[var(--ink-soft)] transition hover:text-[var(--ink)]">Pricing</a>
            <Link to="/contact-us" className="text-sm font-medium text-[var(--ink-soft)] transition hover:text-[var(--ink)]">Contact us</Link>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/login" className="hidden min-h-11 items-center px-3 text-sm font-semibold sm:inline-flex">Log in</Link>
            <button type="button" onClick={() => openOnboarding()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[#263653]">
              Get started <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </nav>
      </header>

      <main id="top">
        <section className="overflow-hidden bg-[var(--paper)] px-4 pb-20 pt-32 sm:px-6 sm:pb-28 sm:pt-40 lg:px-8">
          <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[0.95fr_1.05fr]">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/80 px-3.5 py-2 text-xs font-semibold tracking-wide text-[var(--teal)]">
                <Sparkles className="h-4 w-4" /> MADE FOR EDUCATION CONSULTANCIES
              </span>
              <h1 className="gx-display mt-6 max-w-2xl text-5xl font-medium leading-[1.04] sm:text-6xl lg:text-7xl">Run every student journey from one place.</h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-[var(--ink-soft)]">Connect enquiries, applications, documents, visa steps, payments, and alumni in one workspace your whole team can follow.</p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <button type="button" onClick={() => openOnboarding()} className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-7 py-3.5 font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#0B5C56]">
                  Start free trial <ArrowRight className="h-4 w-4" />
                </button>
                <a href="#features" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-full border border-[var(--ink)]/20 bg-white px-7 py-3.5 font-semibold transition hover:border-[var(--ink)]/50">
                  Explore the CRM <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--ink-soft)]">
                <span className="inline-flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[var(--teal)]" />5-day free trial</span>
                <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[var(--teal)]" />No card needed to begin</span>
              </div>
            </Reveal>

            <Reveal delay={0.08}>
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 24, rotate: 1 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ duration: 0.75, ease: "easeOut" }}
                className="relative rounded-[28px] border border-[var(--line)] bg-white p-3 shadow-[0_30px_80px_-35px_rgba(20,33,61,0.42)]"
              >
                <img src="/crm-dashboard.png" alt="SOZO CRM student pipeline dashboard" className="aspect-[16/10] w-full rounded-[20px] border border-[var(--line)] object-cover object-top" />
                <div className="absolute -bottom-5 left-5 flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-white p-4 shadow-xl sm:left-9">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]"><FileCheck2 className="h-5 w-5" /></span>
                  <div><p className="text-xs text-[var(--ink-soft)]">Application progress</p><p className="text-sm font-semibold">Every milestone in view</p></div>
                </div>
              </motion.div>
            </Reveal>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Reveal className="max-w-2xl">
              <p className="text-sm font-semibold text-[var(--teal)]">ONE CONNECTED WORKSPACE</p>
              <h2 className="gx-display mt-3 text-4xl font-medium sm:text-5xl">A calmer way to move every case forward.</h2>
              <p className="mt-4 text-lg leading-8 text-[var(--ink-soft)]">Keep the moving parts connected, so your team can spend more time helping students and less time chasing updates.</p>
            </Reveal>
            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map(({ icon: Icon, title: featureTitle, text }, index) => (
                <Reveal key={featureTitle} delay={(index % 3) * 0.05} className="h-full">
                  <article className="h-full rounded-3xl border border-[var(--line)] bg-white p-7 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]"><Icon className="h-5 w-5" /></span>
                    <h3 className="mt-5 text-lg font-semibold">{featureTitle}</h3>
                    <p className="mt-2 leading-7 text-[var(--ink-soft)]">{text}</p>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-24 bg-[var(--paper)] px-4 py-24 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold text-[var(--teal)]">PRICING THAT GROWS WITH YOU</p>
              <h2 className="gx-display mt-3 text-4xl font-medium sm:text-5xl">Choose the right starting point.</h2>
              <p className="mt-4 text-lg leading-8 text-[var(--ink-soft)]">Create your workspace in a few minutes. You can refine your setup as your team grows.</p>
            </Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {plans.map((plan, index) => (
                <Reveal key={plan.name} delay={index * 0.06} className="h-full">
                  <article className={`relative flex h-full flex-col rounded-3xl border p-8 ${plan.featured ? "border-[var(--ink)] bg-[var(--ink)] text-white shadow-2xl shadow-slate-900/15" : "border-[var(--line)] bg-white"}`}>
                    {plan.featured && <span className="absolute -top-3 left-8 rounded-full bg-[var(--amber)] px-3 py-1 text-xs font-bold text-[var(--ink)]">Most popular</span>}
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    <p className="gx-display mt-5 text-4xl font-medium">{plan.code === "Enterprise" || catalogPrices[plan.code] === null ? "Custom" : catalogPrices[plan.code] !== undefined ? `₹${Math.round((catalogPrices[plan.code] || 0) * 0.82).toLocaleString("en-IN")}` : plan.price}</p>
                    <p className={`mt-1 text-sm ${plan.featured ? "text-white/65" : "text-[var(--ink-soft)]"}`}>{plan.code === "Enterprise" || catalogPrices[plan.code] === null ? plan.note : catalogPrices[plan.code] !== undefined ? "per month · GST not included" : plan.note}</p>
                    <p className={`mt-5 min-h-14 leading-7 ${plan.featured ? "text-white/80" : "text-[var(--ink-soft)]"}`}>{plan.description}</p>
                    <ul className="mt-6 flex-1 space-y-3 text-sm">
                      {[plan.users, ...plan.features].map((item) => <li key={item} className="flex items-start gap-2.5"><Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.featured ? "text-[var(--amber)]" : "text-[var(--teal)]"}`} />{item}</li>)}
                    </ul>
                    <button type="button" onClick={() => openOnboarding(plan.code)} className={`mt-8 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-semibold transition ${plan.featured ? "bg-[var(--amber)] text-[var(--ink)] hover:brightness-95" : "border border-[var(--ink)]/20 hover:border-[var(--ink)]"}`}>
                      {plan.code === "Enterprise" ? "Request a custom plan" : `Choose ${plan.name}`} <ArrowRight className="h-4 w-4" />
                    </button>
                  </article>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[var(--ink)] px-4 py-20 text-white sm:px-6 lg:px-8">
          <Reveal className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 sm:flex-row sm:items-center">
            <div><h2 className="gx-display text-4xl font-medium">Ready to bring your workflow together?</h2><p className="mt-3 text-white/70">Start with a free trial and make the workspace yours.</p></div>
            <button type="button" onClick={() => openOnboarding()} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 font-semibold text-[var(--ink)] transition hover:bg-[var(--paper)]">Build my workspace <ArrowRight className="h-4 w-4" /></button>
          </Reveal>
        </section>
      </main>

      <footer className="border-t border-[var(--line)] bg-white px-4 py-9 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div><p className="gx-display text-lg font-semibold">SOZO CRM</p><p className="mt-1 text-sm text-[var(--ink-soft)]">A product by Sozo Innovations</p></div>
          <nav aria-label="Footer" className="flex gap-6 text-sm text-[var(--ink-soft)]"><Link to="/contact-us" className="hover:text-[var(--ink)]">Contact us</Link><Link to="/privacy-policy" className="hover:text-[var(--ink)]">Privacy</Link><Link to="/terms-of-service" className="hover:text-[var(--ink)]">Terms</Link></nav>
        </div>
        <p className="mx-auto mt-7 max-w-7xl text-xs text-[var(--ink-soft)]">© {new Date().getFullYear()} SOZO CRM. All rights reserved.</p>
      </footer>

      <AnimatePresence>
        {isOnboardingOpen ? (
          <motion.div
            key="onboarding-backdrop"
            className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onMouseDown={(event) => { if (event.target === event.currentTarget) closeOnboarding(); }}
          >
            <motion.section
              role="dialog" aria-modal="true" aria-labelledby="onboarding-title"
              initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.99 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="my-auto w-full max-w-2xl overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
            >
              <div className="relative overflow-hidden bg-[var(--ink)] px-6 py-7 text-white sm:px-9 sm:py-8">
                <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" />
                <button type="button" onClick={closeOnboarding} aria-label="Close onboarding" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
                <p className="relative text-xs font-semibold uppercase tracking-[0.16em] text-[var(--amber)]">{result ? "YOU'RE ALL SET" : "SOZO CRM WORKSPACE SETUP"}</p>
                <h2 id="onboarding-title" className="gx-display relative mt-2 pr-10 text-3xl font-medium sm:text-4xl">{result ? "Your CRM is ready." : title}</h2>
                <p className="relative mt-2 max-w-lg text-sm leading-6 text-white/70">{result ? "Your administrator access has been created. Keep your temporary password safe." : "A few details now, then your workspace is ready for your team."}</p>
                {!result && <div className="relative mt-6 flex items-center gap-3" aria-label={`Step ${step} of 3`}>
                  {[1, 2, 3].map((index) => <div key={index} className="flex flex-1 items-center gap-2">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold transition ${step >= index ? "bg-[var(--amber)] text-[var(--ink)]" : "bg-white/10 text-white/55"}`}>{step > index ? <Check className="h-4 w-4" /> : index}</span>
                    {index < 3 && <span className={`h-px flex-1 transition ${step > index ? "bg-[var(--amber)]" : "bg-white/20"}`} />}
                  </div>)}
                </div>}
              </div>

              <div className="max-h-[70vh] overflow-y-auto px-6 py-6 sm:px-9 sm:py-8">
                <AnimatePresence mode="wait" initial={false}>
                  {result ? (
                    <motion.div key="success" initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="space-y-5">
                      <div className="flex items-start gap-3 rounded-2xl bg-[var(--teal-tint)] p-4"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" /><p className="text-sm leading-6 text-[var(--ink-soft)]"><span className="font-semibold text-[var(--ink)]">{result.workspace.name}</span> is ready on a <span className="font-semibold text-[var(--ink)]">{result.workspace.plan}</span>.{result.workspace.requestedPlan ? " Your custom plan request is recorded; our team will contact you to discuss pricing and setup." : ""} These admin credentials are shown once here.</p></div>
                      <div className="grid gap-3 rounded-2xl border border-[var(--line)] p-4 sm:grid-cols-2 sm:p-5">
                        <Credential label="Admin GX ID" value={result.admin.gxId} />
                        <Credential label="Temporary password" value={result.admin.temporaryPassword} />
                        <Credential label="Login email" value={result.admin.email} />
                        <Credential label="Workspace code" value={result.workspace.shortCode} />
                        {result.workspace.url && <Credential label="Workspace URL" value={`${window.location.origin}${result.workspace.url}`} />}
                      </div>
                      <p className="flex items-start gap-2 text-xs leading-5 text-[var(--ink-soft)]"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal)]" />You’ll be asked to change the temporary password at your first sign-in. We’ve also sent these details to your email if delivery is configured.</p>
                      <button type="button" onClick={goToLogin} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 font-semibold text-white transition hover:bg-[#0B5C56]">Go to login <ArrowRight className="h-4 w-4" /></button>
                    </motion.div>
                  ) : (
                    <motion.form key={`step-${step}`} ref={stepForm} onSubmit={createWorkspace} initial={reduceMotion ? false : { opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.2 }} className="space-y-5">
                      <div className="mb-1"><p className="text-xs font-semibold uppercase tracking-[0.13em] text-[var(--teal)]">STEP 0{step}</p><h3 className="gx-display mt-1 text-2xl font-medium">{stepTitles[step - 1]}</h3></div>
                      {step === 1 && <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Your name" required><input className={fieldClass} autoComplete="name" required value={form.name} onChange={(e) => updateForm("name", e.target.value)} placeholder="Full name" /></Field>
                        <Field label="Consultancy name" required><input className={fieldClass} autoComplete="organization" required value={form.organization} onChange={(e) => updateForm("organization", e.target.value)} placeholder="Your organization" /></Field>
                        <Field label="Work email" required><input className={fieldClass} type="email" autoComplete="email" required value={form.email} onChange={(e) => updateForm("email", e.target.value)} placeholder="you@company.com" /></Field>
                        <Field label="Phone or WhatsApp" required><input className={fieldClass} type="tel" autoComplete="tel" minLength={7} required value={form.phone} onChange={(e) => updateForm("phone", e.target.value)} placeholder="+91 98765 43210" /></Field>
                      </div>}

                      {step === 2 && <div className="space-y-4">
                        <Field label="How many people will use SOZO CRM?"><select className={fieldClass} value={form.teamSize} onChange={(e) => updateForm("teamSize", e.target.value)}><option value="">Choose team size</option><option>1–3 people</option><option>4–10 people</option><option>11–25 people</option><option>26+ people</option></select></Field>
                        <Field label="What would you like to manage first?"><select className={fieldClass} value={form.focus} onChange={(e) => updateForm("focus", e.target.value)}><option value="">Choose a priority</option><option>Lead follow-up and pipeline</option><option>Student applications and documents</option><option>Agent and visa workflows</option><option>Payments, reporting and operations</option><option>All of the above</option></select></Field>
                        <div className="flex items-start gap-3 rounded-2xl bg-[var(--paper)] p-4"><UsersRound className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" /><p className="text-sm leading-6 text-[var(--ink-soft)]">Your choices help us prepare the workspace. You can adjust your team and CRM setup any time.</p></div>
                      </div>}

                      {step === 3 && <div className="space-y-4">
                        <div className="rounded-2xl border border-[var(--line)] divide-y divide-[var(--line)]">
                          <ReviewRow label="Administrator" value={form.name} />
                          <ReviewRow label="Organization" value={form.organization} />
                          <ReviewRow label="Email" value={form.email} />
                          <ReviewRow label="Phone" value={form.phone} />
                          <ReviewRow label="Team size" value={form.teamSize || "Not specified"} />
                          <ReviewRow label="First priority" value={form.focus || "We'll decide later"} />
                          <ReviewRow label="Plan" value={selectedPlanLabel || "5-day free trial"} />
                        </div>
                        <div className="flex items-start gap-3 rounded-2xl bg-[var(--teal-tint)] p-4"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" /><p className="text-sm leading-6 text-[var(--ink-soft)]">We’ll create a separate workspace for your consultancy and set up your first administrator account.</p></div>
                      </div>}

                      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
                      <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-between">
                        {step > 1 ? <button type="button" onClick={() => { setError(""); setStep((current) => current - 1); }} className="min-h-11 rounded-xl px-4 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">Back</button> : <span />}
                        {step < 3 ? <button type="button" onClick={() => { if (step === 1 && !stepForm.current?.reportValidity()) return; setError(""); setStep((current) => current + 1); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56]">Continue <ArrowRight className="h-4 w-4" /></button> : <button type="submit" disabled={submitting} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60"><Sparkles className="h-4 w-4" />{submitting ? "Creating workspace…" : "Create my workspace"}</button>}
                      </div>
                      <p className="text-center text-xs leading-5 text-[var(--ink-soft)]">{selectedPlan === "Enterprise" ? "We’ll record your custom plan request and start your 5-day trial workspace." : selectedPlan ? "Your workspace will be ready as soon as setup finishes." : "5-day free trial · no credit card required."}</p>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </motion.section>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return <label className="block text-sm font-semibold text-[var(--ink)]">{label}{required && <span className="ml-1 text-rose-600">*</span>}{children}</label>;
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4 px-4 py-3.5 text-sm"><dt className="text-[var(--ink-soft)]">{label}</dt><dd className="text-right font-semibold text-[var(--ink)]">{value}</dd></div>;
}

function Credential({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-xl bg-[var(--paper)] p-3.5"><p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-soft)]">{label}</p><p className="mt-1 break-all font-mono text-sm font-semibold text-[var(--ink)]">{value}</p></div>;
}
