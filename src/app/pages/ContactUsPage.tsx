import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, MessageSquareText, Phone, Send } from "lucide-react";
import { publicPlatformApi } from "../../lib/api";

const inputClass = "mt-2 block w-full rounded-xl border border-[#E4DED3] bg-white px-4 py-3 text-sm text-[#14213D] outline-none transition placeholder:text-slate-400 focus:border-[#0F766E] focus:ring-4 focus:ring-[#0F766E]/10";

export function ContactUsPage() {
  const [form, setForm] = useState({ name: "", email: "", phone: "", company: "", subject: "", message: "", website: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      await publicPlatformApi.submitContact(form);
      setSent(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "We couldn't send your message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F4EE] px-4 py-8 text-[#14213D] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#4B5566] transition hover:text-[#0F766E]"><ArrowLeft className="h-4 w-4" /> Back to SOZO CRM</Link>
        <div className="mt-10 grid overflow-hidden rounded-[28px] border border-[#E4DED3] bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-[0.82fr_1.18fr]">
          <section className="bg-[#14213D] p-8 text-white sm:p-10 lg:p-12">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#B5E0D9]"><MessageSquareText className="h-4 w-4" /> Contact SOZO CRM</span>
            <h1 className="mt-7 font-[Fraunces,Georgia,serif] text-4xl leading-tight sm:text-5xl">Let’s make your workflow work better.</h1>
            <p className="mt-5 max-w-md leading-7 text-white/70">Tell us about your consultancy and what you need from your CRM. Our team will follow up about plans, setup, or any other question.</p>
            <div className="mt-10 space-y-5 border-t border-white/15 pt-7 text-sm text-white/80">
              <div className="flex items-start gap-3"><Mail className="mt-0.5 h-5 w-5 text-[#F2B544]" /><p>sozoinnovations.connect@gmail.com</p></div>
              <div className="flex items-start gap-3"><Phone className="mt-0.5 h-5 w-5 text-[#F2B544]" /><p>+91 8185946756.</p></div>
            </div>
            <Link to="/#pricing" className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-[#F2B544] hover:text-white">Explore plans <ArrowRight className="h-4 w-4" /></Link>
          </section>

          <section className="p-6 sm:p-10 lg:p-12" aria-label="Contact form">
            {sent ? (
              <div className="flex min-h-[460px] flex-col items-center justify-center text-center">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#E3F1EE] text-[#0F766E]"><CheckCircle2 className="h-7 w-7" /></span>
                <h2 className="mt-5 font-[Fraunces,Georgia,serif] text-3xl">Message received</h2>
                <p className="mt-3 max-w-sm leading-7 text-[#4B5566]">Thanks for reaching out. Your enquiry is with the SOZO CRM team.</p>
                <Link to="/" className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white hover:bg-[#0B5C56]">Back to home <ArrowRight className="h-4 w-4" /></Link>
              </div>
            ) : (
              <>
                <h2 className="font-[Fraunces,Georgia,serif] text-3xl">Send us a message</h2>
                <p className="mt-2 text-sm leading-6 text-[#4B5566]">Fields marked with * are required.</p>
                <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <label className="block text-sm font-semibold">Your name *<input className={inputClass} required minLength={2} maxLength={120} autoComplete="name" value={form.name} onChange={(event) => update("name", event.target.value)} placeholder="Name" /></label>
                    <label className="block text-sm font-semibold">Work email *<input className={inputClass} required type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@company.com" /></label>
                    <label className="block text-sm font-semibold">Phone or WhatsApp<input className={inputClass} type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update("phone", event.target.value)} placeholder="Optional" /></label>
                    <label className="block text-sm font-semibold">Consultancy name<input className={inputClass} autoComplete="organization" value={form.company} onChange={(event) => update("company", event.target.value)} placeholder="Optional" /></label>
                  </div>
                  <label className="block text-sm font-semibold">What can we help with? *<select className={inputClass} required value={form.subject} onChange={(event) => update("subject", event.target.value)}><option value="">Choose a topic</option><option value="Plan and pricing enquiry">Plan and pricing</option><option value="Custom plan enquiry">Custom plan</option><option value="Product demo request">Product demo</option><option value="General enquiry">Something else</option></select></label>
                  <label className="block text-sm font-semibold">Message *<textarea className={`${inputClass} min-h-32 resize-y`} required minLength={10} maxLength={5000} value={form.message} onChange={(event) => update("message", event.target.value)} placeholder="Tell us what you’re looking for…" /></label>
                  <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">Leave this field empty<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => update("website", event.target.value)} /></label>
                  {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}
                  <button type="submit" disabled={sending} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60"><Send className="h-4 w-4" />{sending ? "Sending…" : "Send enquiry"}</button>
                </form>
              </>
            )}
          </section>
        </div>
        <p className="mt-6 text-center text-xs text-[#4B5566]">A product by Sozo Innovations · <Link to="/privacy-policy" className="underline underline-offset-2">Privacy</Link> · <Link to="/terms-of-service" className="underline underline-offset-2">Terms</Link></p>
      </div>
    </main>
  );
}
