import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Copy, Loader2, LockKeyhole, X } from "lucide-react";
import { toast } from "sonner";
import { userApi } from "../../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

interface AddAgentManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitSuccess?: () => void;
}

const emptyForm = { name: "", email: "", phone: "" };

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3.5 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

function CopyableValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it manually.");
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-[var(--paper)] p-3.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[var(--ink-soft)]">{label}</p>
        <p className="mt-1 break-all font-mono text-sm font-semibold text-[var(--ink)] select-all">{value}</p>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--ink)]/20 bg-white px-3 text-xs font-semibold transition hover:border-[var(--ink)]"
      >
        {copied ? <CheckCircle2 className="h-4 w-4 text-[var(--teal)]" /> : <Copy className="h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function AddAgentManagerModal({ isOpen, onClose, onSubmitSuccess }: AddAgentManagerModalProps) {
  const reduceMotion = useReducedMotion();
  const [formData, setFormData] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successData, setSuccessData] = useState<{ gxId: string; autoPassword?: string } | null>(null);

  const handleClose = () => {
    if (loading) return;
    setSuccessData(null);
    setFormData(emptyForm);
    setError("");
    onClose();
  };

  // Escape closes the dialog
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, loading]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res: any = await userApi.createAgentManager({ name: formData.name.trim(), email: formData.email.trim(), phone: formData.phone.trim() });
      const data = res.data || res;
      const user = data.agentManager || data.user || data;

      setSuccessData({
        gxId: user.gxId || "N/A",
        autoPassword: data.password || user.password || data.autoPassword || user.autoPassword || res.autoPassword || undefined,
      });

      if (onSubmitSuccess) onSubmitSuccess();
    } catch (err: any) {
      setError(err.message || "We couldn't create this agent manager. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="add-agent-manager"
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            // The credentials are only shown once, so only the form step closes on a backdrop click.
            if (e.target === e.currentTarget && !successData) handleClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="agent-manager-title"
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="gx-app my-auto w-full max-w-md overflow-hidden rounded-t-[28px] bg-white text-[var(--ink)] shadow-2xl sm:rounded-[28px]"
          >
            <style>{`
              @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
              .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
              .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
              .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
            `}</style>

            <div className="relative overflow-hidden bg-[var(--ink)] px-6 py-6 text-white sm:px-8">
              <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" />
              <button type="button" onClick={handleClose} disabled={loading} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white">
                <X className="h-5 w-5" />
              </button>
              <h2 id="agent-manager-title" className="gx-display relative pr-10 text-3xl font-medium">
                {successData ? "Manager account created" : "Add agent manager"}
              </h2>
              <p className="relative mt-2 text-sm leading-6 text-white/70">
                {successData ? "Share these login details with the new manager." : "Create an account for someone who will manage your agents."}
              </p>
            </div>

            {successData ? (
              <div className="space-y-4 px-6 py-6 sm:px-8 sm:py-7">
                <div className="flex items-start gap-3 rounded-2xl bg-[var(--teal-tint)] p-4">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--teal)]" />
                  <p className="text-sm leading-6 text-[var(--ink-soft)]">
                    <span className="font-semibold text-[var(--ink)]">{formData.name || "The manager"}</span> can now sign in with the details below.
                  </p>
                </div>

                <CopyableValue label="GX ID (username)" value={successData.gxId} />
                {successData.autoPassword ? (
                  <CopyableValue label="Generated password" value={successData.autoPassword} />
                ) : (
                  <p className="rounded-xl bg-[var(--paper)] p-3.5 text-sm text-[var(--ink-soft)]">No password was returned for this account. Reset it from the manager's profile before sharing access.</p>
                )}

                <p className="flex items-start gap-2 text-xs leading-5 text-[var(--ink-soft)]">
                  <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal)]" />
                  These details are shown only once. Copy them before you close this window.
                </p>

                <button type="button" onClick={handleClose} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--teal)] px-5 font-semibold text-white transition hover:bg-[#0B5C56]">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="px-6 py-6 sm:px-8 sm:py-7">
                {error && (
                  <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                    {error}
                  </p>
                )}

                <div className="space-y-4">
                  <label className="block text-sm font-semibold">
                    Full name <span className="text-rose-600">*</span>
                    <SmoothInput
                      type="text"
                      required
                      autoFocus
                      autoComplete="off"
                      value={formData.name}
                      onChange={(e: any) => setFormData({ ...formData, name: e.target.value })}
                      className={fieldClass}
                      placeholder="Full name"
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Email address <span className="text-rose-600">*</span>
                    <SmoothInput
                      type="email"
                      required
                      autoComplete="off"
                      value={formData.email}
                      onChange={(e: any) => setFormData({ ...formData, email: e.target.value })}
                      className={fieldClass}
                      placeholder="manager@company.com"
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Phone number <span className="text-rose-600">*</span>
                    <SmoothInput
                      type="tel"
                      required
                      autoComplete="off"
                      value={formData.phone}
                      onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })}
                      className={fieldClass}
                      placeholder="+91 98765 43210"
                    />
                  </label>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
                  <button type="button" onClick={handleClose} disabled={loading} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                    Cancel
                  </button>
                  <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60">
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loading ? "Creating…" : "Create manager"}
                  </button>
                </div>
              </form>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}