import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, ChevronDown, Copy, Loader2, LockKeyhole, X } from "lucide-react";
import { toast } from "sonner";
import { amApi, counsellorApi } from "../../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

interface AddStudentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const emptyForm = {
  fullName: "",
  email: "",
  contact: "",
  alternateContact: "",
  country: "",
  interestedUniversity: "",
  interestedLocation: "",
  interestedProgram: "",
  educationBackground: "",
  percentage: "",
  passingYear: "",
  loanStatus: "Required",
  universityType: "Public",
  intake: "",
  budgetRange: "",
  assignedAgentGxId: "",
};
type FormState = typeof emptyForm;

const countries = [
  { value: "UK", label: "United Kingdom" },
  { value: "USA", label: "USA" },
  { value: "Canada", label: "Canada" },
  { value: "Australia", label: "Australia" },
  { value: "Ireland", label: "Ireland" },
  { value: "Germany", label: "Germany" },
];

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3.5 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

function TextField({ label, value, onChange, required, type = "text", placeholder, inputMode }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; type?: string; placeholder?: string; inputMode?: "numeric" | "text" }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {required && <span className="ml-1 text-rose-600">*</span>}
      <SmoothInput type={type} required={required} autoComplete="off" inputMode={inputMode} value={value} onChange={(e: any) => onChange(e.target.value)} className={fieldClass} placeholder={placeholder} />
    </label>
  );
}

function SelectField({ label, value, onChange, required, placeholder, options }: { label: string; value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string; options: { value: string; label: string }[] }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {required && <span className="ml-1 text-rose-600">*</span>}
      <div className="relative">
        <select required={required} value={value} onChange={(e) => onChange(e.target.value)} className={`${fieldClass} appearance-none pr-11 ${value || !placeholder ? "" : "text-slate-400"}`}>
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value} className="text-[var(--ink)]">{o.label}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" />
      </div>
    </label>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset>
      <legend className="gx-display text-xl font-medium">{title}</legend>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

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
      <button type="button" onClick={copy} aria-label={`Copy ${label}`} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--ink)]/20 bg-white px-3 text-xs font-semibold transition hover:border-[var(--ink)]">
        {copied ? <CheckCircle2 className="h-4 w-4 text-[var(--teal)]" /> : <Copy className="h-4 w-4" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export function AddStudentModal({ isOpen, onClose, onSuccess }: AddStudentModalProps) {
  const reduceMotion = useReducedMotion();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successData, setSuccessData] = useState<{ gxId?: string; password?: string; message: string } | null>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [formData, setFormData] = useState<FormState>(emptyForm);

  const role = localStorage.getItem("userRole") || "ADMIN";
  const isAM = role === "AGENT_MANAGER";
  const isCounsellor = role === "COUNSELLOR";

  const set = (key: keyof FormState) => (value: string) => setFormData((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (isOpen && isAM) fetchMyAgents();
  }, [isOpen, isAM]);

  const fetchMyAgents = async () => {
    try {
      const res: any = await amApi.agents.list();
      setAgents(res.data?.agents || []);
    } catch (err) {
      console.error("Failed to fetch agents", err);
      toast.error("We couldn't load your agents.");
    }
  };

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
      const payload = {
        name: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.contact.trim(),
        alternateContact: formData.alternateContact.trim(),
        interestedCountry: formData.country,
        interestedUniversity: formData.interestedUniversity.trim(),
        interestedLocation: formData.interestedLocation.trim(),
        interestedProgram: formData.interestedProgram.trim(),
        educationBackground: formData.educationBackground.trim(),
        percentage: formData.percentage.trim(),
        passingYear: formData.passingYear.trim(),
        loanStatus: formData.loanStatus,
        universityType: formData.universityType,
        intake: formData.intake.trim(),
        budgetRange: formData.budgetRange.trim(),
      };

      const res: any = isCounsellor
        ? await counsellorApi.createStudent(payload)
        : await amApi.students.create({ ...payload, assignedAgentGxId: formData.assignedAgentGxId });

      setSuccessData({
        // The original invented a random "GXST…" ID when the API returned none. That would hand out an ID that doesn't exist.
        gxId: res.data?.credentials?.gxId || res.data?.student?.gxId || res.data?.gxId || undefined,
        password: res.data?.credentials?.password,
        message: "Student record created and assigned successfully.",
      });
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "We couldn't create this student record. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="add-student"
          className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => {
            // A half-filled long form or one-time credentials shouldn't vanish on a stray click.
            if (e.target === e.currentTarget && !successData && !formData.fullName && !formData.contact && !formData.email) handleClose();
          }}
        >
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-student-title"
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className={`gx-app my-auto w-full overflow-hidden rounded-t-[28px] bg-white text-[var(--ink)] shadow-2xl sm:rounded-[28px] ${successData ? "max-w-md" : "max-w-4xl"}`}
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
              <h2 id="add-student-title" className="gx-display relative pr-10 text-3xl font-medium">
                {successData ? "Student record created" : "Create student record"}
              </h2>
              <p className="relative mt-2 text-sm leading-6 text-white/70">
                {successData ? successData.message : isCounsellor ? "Add a student to your pipeline." : "Add a student to the pipeline and link them to an agent."}
              </p>
            </div>

            {successData ? (
              <div className="space-y-4 px-6 py-6 sm:px-8 sm:py-7">
                {successData.gxId ? (
                  <CopyableValue label="Student ID" value={successData.gxId} />
                ) : (
                  <p className="rounded-xl bg-[var(--paper)] p-3.5 text-sm text-[var(--ink-soft)]">The student was saved, but no ID was returned. Refresh the Students page to find their ID.</p>
                )}
                {successData.password && <CopyableValue label="Temporary password" value={successData.password} />}

                {successData.password && (
                  <p className="flex items-start gap-2 text-xs leading-5 text-[var(--ink-soft)]">
                    <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[var(--teal)]" />
                    These details are shown only once. Copy them before you close this window.
                  </p>
                )}

                <button type="button" onClick={handleClose} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[var(--teal)] px-5 font-semibold text-white transition hover:bg-[#0B5C56]">
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="max-h-[62vh] space-y-8 overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">
                  {error && (
                    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {error}
                    </p>
                  )}

                  <Section title="Student details">
                    <TextField label="Full name" required value={formData.fullName} onChange={set("fullName")} placeholder="Full name" />
                    <TextField label="Contact number" required type="tel" value={formData.contact} onChange={set("contact")} placeholder="+91 98765 43210" />
                    <TextField label="Email address" required type="email" value={formData.email} onChange={set("email")} placeholder="name@example.com" />
                    <TextField label="Alternate contact" type="tel" value={formData.alternateContact} onChange={set("alternateContact")} placeholder="Optional" />
                  </Section>

                  <Section title="Study preferences">
                    <SelectField label="Preferred country" required value={formData.country} onChange={set("country")} placeholder="Select country" options={countries} />
                    <TextField label="Interested university" value={formData.interestedUniversity} onChange={set("interestedUniversity")} placeholder="e.g. University of Oxford" />
                    <TextField label="Interested location" value={formData.interestedLocation} onChange={set("interestedLocation")} placeholder="e.g. Oxford" />
                    <TextField label="Interested program" value={formData.interestedProgram} onChange={set("interestedProgram")} placeholder="e.g. MS in Computer Science" />
                    <TextField label="Intake" value={formData.intake} onChange={set("intake")} placeholder="e.g. Fall 2026" />
                    <SelectField label="University type" value={formData.universityType} onChange={set("universityType")} options={["Public", "Private", "Any"].map((v) => ({ value: v, label: v }))} />
                  </Section>

                  <Section title="Education and budget">
                    <TextField label="Education background" value={formData.educationBackground} onChange={set("educationBackground")} placeholder="e.g. B.Tech in IT" />
                    <TextField label="Percentage" value={formData.percentage} onChange={set("percentage")} placeholder="e.g. 85%" />
                    <TextField label="Passing year" inputMode="numeric" value={formData.passingYear} onChange={set("passingYear")} placeholder="e.g. 2024" />
                    <TextField label="Budget range" value={formData.budgetRange} onChange={set("budgetRange")} placeholder="e.g. ₹20L - ₹30L" />
                    <SelectField label="Loan status" value={formData.loanStatus} onChange={set("loanStatus")} options={["Required", "Not Required", "In Progress", "Approved"].map((v) => ({ value: v, label: v }))} />
                  </Section>

                  {!isCounsellor && (
                    <Section title="Assignment">
                      <div className="sm:col-span-2 lg:col-span-1">
                        <SelectField
                          label="Assign to agent (optional)"
                          value={formData.assignedAgentGxId}
                          onChange={set("assignedAgentGxId")}
                          placeholder="Select one of your agents"
                          options={agents.map((a) => ({ value: a.gxId, label: `${a.businessName} (${a.gxId})` }))}
                        />
                      </div>
                    </Section>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] px-6 py-5 sm:flex-row sm:justify-end sm:px-8">
                  <button type="button" onClick={handleClose} disabled={loading} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                    Cancel
                  </button>
                  <button type="submit" disabled={loading} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60">
                    {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                    {loading ? "Creating…" : "Create student"}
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