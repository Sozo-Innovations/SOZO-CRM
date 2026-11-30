import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronDown, Loader2, X } from "lucide-react";
import { leadApi } from "../../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const emptyForm = { name: "", email: "", phone: "", country: "", interest: "", course: "", source: "", notes: "" };

const countries = ["USA", "Canada", "UK", "Australia", "Ireland", "India", "China"];
const studyLevels = ["Bachelors", "Masters", "MBA", "PhD"];
const sources = ["Website", "Facebook Ads", "Google Ads", "Instagram", "LinkedIn", "Referral", "Walk-in"];

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3.5 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

function SelectField({ label, value, onChange, placeholder, options }: { label: string; value: string; onChange: (v: string) => void; placeholder: string; options: string[] }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <div className="relative">
        <select value={value} onChange={(e) => onChange(e.target.value)} className={`${fieldClass} appearance-none pr-11 ${value ? "" : "text-slate-400"}`}>
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o} value={o} className="text-[var(--ink)]">{o}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
      </div>
    </label>
  );
}

export function AddLeadModal({ isOpen, onClose, onSuccess }: AddLeadModalProps) {
  const reduceMotion = useReducedMotion();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [formData, setFormData] = useState(emptyForm);

  const set = (key: keyof typeof emptyForm, value: string) => setFormData((current) => ({ ...current, [key]: value }));

  const handleClose = () => {
    if (loading) return;
    setError("");
    onClose();
  };

  // Escape closes the dialog
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, loading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      await leadApi.createLead({
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        country: formData.country,
        interest: formData.interest,
        course: formData.course.trim(),
        source: formData.source,
        notes: formData.notes.trim(),
      });

      setFormData(emptyForm);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || "We couldn't add this lead. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="add-lead"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto overscroll-contain bg-[var(--ink)]/55 p-3 backdrop-blur-sm sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-lead-title"
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="gx-app my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] bg-white text-[var(--ink)] shadow-2xl sm:max-h-[calc(100dvh-2.5rem)] sm:rounded-[28px]"
          >
            <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
              .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
              .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
              .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
            `}</style>

            <div className="relative shrink-0 overflow-hidden bg-[var(--ink)] px-6 py-6 text-white sm:px-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" />
              <button type="button" onClick={handleClose} disabled={loading} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
              <h2 id="add-lead-title" className="gx-display relative pr-10 text-3xl font-medium">Add new lead</h2>
              <p className="relative mt-2 text-sm leading-6 text-white/70">Capture an enquiry so your team can follow up.</p>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-6 sm:px-8 sm:py-7">
                {error && (
                  <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Full name <span className="text-rose-600">*</span>
                    <SmoothInput type="text" required autoFocus autoComplete="off" value={formData.name} onChange={(e: any) => set("name", e.target.value)} className={fieldClass} placeholder="Full name" />
                  </label>
                  <label className="block text-sm font-semibold">
                    Phone <span className="text-rose-600">*</span>
                    <SmoothInput type="tel" required autoComplete="off" value={formData.phone} onChange={(e: any) => set("phone", e.target.value)} className={fieldClass} placeholder="+91 98765 43210" />
                  </label>
                </div>

                <label className="block text-sm font-semibold">
                  Email
                  <SmoothInput type="email" autoComplete="off" value={formData.email} onChange={(e: any) => set("email", e.target.value)} className={fieldClass} placeholder="name@example.com" />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField label="Country" value={formData.country} onChange={(v) => set("country", v)} placeholder="Select country" options={countries} />
                  <SelectField label="Study level" value={formData.interest} onChange={(v) => set("interest", v)} placeholder="Select level" options={studyLevels} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Course
                    <SmoothInput type="text" value={formData.course} onChange={(e: any) => set("course", e.target.value)} className={fieldClass} placeholder="e.g. Computer Science" />
                  </label>
                  <SelectField label="Lead source" value={formData.source} onChange={(v) => set("source", v)} placeholder="Select source" options={sources} />
                </div>

                <label className="block text-sm font-semibold">
                  Notes
                  <textarea value={formData.notes} onChange={(e) => set("notes", e.target.value)} rows={3} className={`${fieldClass} resize-none`} placeholder="Anything your team should know" />
                </label>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-[var(--line)] px-6 py-5 sm:flex-row sm:justify-end sm:px-8">
                <button type="button" onClick={handleClose} disabled={loading} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60">
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {loading ? "Adding…" : "Add lead"}
                </button>
              </div>
            </form>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
