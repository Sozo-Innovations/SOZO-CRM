import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useParams, Link } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Upload,
} from "lucide-react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { MorphingPopover, MorphingPopoverTrigger, MorphingPopoverContent } from "../components/ui/morphing-popover";
import { studentApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

// The student record is a wide, loosely-typed API object, so it stays flexible here.
type Student = Record<string, any>;

type FieldDef = {
  name: string;
  label: string;
  alt?: string; // fallback key used when `name` is empty
  empty?: string; // text shown when there is no value
  options?: string[]; // renders a <select>
  inputMode?: "text" | "numeric" | "decimal";
};

const OVERVIEW_FIELDS: FieldDef[] = [
  { name: "source", label: "Lead source" },
  { name: "interestedProgram", label: "Interested program", alt: "interest" },
  { name: "interestedCountry", label: "Preferred country", alt: "country" },
  { name: "loanStatus", label: "Loan status", options: ["No", "Yes", "In Progress"] },
];

const ACADEMIC_SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Current education",
    fields: [
      { name: "educationBackground", label: "Education background" },
      { name: "percentage", label: "Percentage / CGPA", inputMode: "decimal" },
      { name: "passingYear", label: "Passing year", inputMode: "numeric" },
    ],
  },
  {
    title: "12th / Inter details",
    fields: [
      { name: "twelfthBoard", label: "Board / University" },
      { name: "twelfthPercentage", label: "Percentage", inputMode: "decimal" },
      { name: "twelfthPassingYear", label: "Passing year", inputMode: "numeric" },
    ],
  },
  {
    title: "10th details",
    fields: [
      { name: "tenthBoard", label: "Board" },
      { name: "tenthPercentage", label: "Percentage", inputMode: "decimal" },
      { name: "tenthPassingYear", label: "Passing year", inputMode: "numeric" },
    ],
  },
  {
    title: "Preferences",
    fields: [
      { name: "intake", label: "Intake preference" },
      { name: "universityType", label: "University type preference", options: ["Public", "Private", "Any"] },
    ],
  },
  {
    title: "Language & tests",
    fields: [
      { name: "ieltsStatus", label: "IELTS status / score", empty: "Not provided" },
      { name: "passportStatus", label: "Passport status" },
      { name: "passportNumber", label: "Passport number" },
      { name: "budgetRange", label: "Budget range" },
    ],
  },
];

const TEST_FIELDS: FieldDef[] = [
  { name: "greScore", label: "GRE", empty: "Not provided" },
  { name: "gmatScore", label: "GMAT", empty: "Not provided" },
];

const STAGES = ["New", "Counseling", "Shortlisting", "Application", "Offer Letter", "Visa Process", "Enrolled"];

const INITIAL_DOCS = [
  { name: "Passport", type: "PASSPORT" },
  { name: "10th Marksheet", type: "ACADEMIC" },
  { name: "12th Marksheet", type: "ACADEMIC" },
  { name: "Degree Certificate", type: "ACADEMIC" },
  { name: "Transcripts", type: "ACADEMIC" },
  { name: "Resume/CV", type: "OTHER" },
  { name: "Statement of Purpose", type: "OTHER" },
  { name: "Letter of Recommendation 1", type: "OTHER" },
  { name: "Letter of Recommendation 2", type: "OTHER" },
];

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "academic", label: "Academic details" },
  { id: "documents", label: "Documents" },
  { id: "communication", label: "Communication" },
  { id: "application", label: "Application status" },
];

const inputClass =
  "mt-1.5 block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3.5 py-2 text-sm text-[var(--ink)] outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";

const getStored = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const formatDate = (v?: string) => {
  if (!v) return "N/A";
  const d = new Date(v);
  return isNaN(d.getTime()) ? "N/A" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const formatDateTime = (v?: string) => {
  if (!v) return "";
  const d = new Date(v);
  return isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
};

const initials = (name?: string) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "S";

const fieldValue = (obj: Student, f: FieldDef) => obj[f.name] || (f.alt ? obj[f.alt] : "") || "";

const styleBlock = (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
    .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
    .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
    .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
  `}</style>
);

function Field({
  field,
  student,
  formData,
  isEditing,
  onChange,
}: {
  field: FieldDef;
  student: Student;
  formData: Student;
  isEditing: boolean;
  onChange: (name: string, value: string) => void;
}) {
  const id = `field-${field.name}`;
  if (!isEditing) {
    return (
      <div>
        <dt className="text-xs font-semibold text-[var(--ink-soft)]">{field.label}</dt>
        <dd className="mt-0.5 break-words text-sm font-semibold">{fieldValue(student, field) || field.empty || "N/A"}</dd>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-[var(--ink-soft)]">{field.label}</label>
      {field.options ? (
        <select id={id} value={formData[field.name] || field.options[0]} onChange={(e) => onChange(field.name, e.target.value)} className={inputClass}>
          {field.options.map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      ) : (
        <SmoothInput id={id} type="text" inputMode={field.inputMode} value={fieldValue(formData, field)} onChange={(e) => onChange(field.name, e.target.value)} className={inputClass} />
      )}
    </div>
  );
}

function FieldGroup({ isEditing, children }: { isEditing: boolean; children: React.ReactNode }) {
  return isEditing ? <div className="space-y-4">{children}</div> : <dl className="space-y-4">{children}</dl>;
}

export function StudentDetailsPage() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState("overview");
  const [student, setStudent] = useState<Student | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingStage, setUpdatingStage] = useState(false);
  const [formData, setFormData] = useState<Student>({});
  const latestRequest = useRef(0);

  // UI-only gate. The update endpoints must also enforce permissions on the server.
  const [isCounsellor] = useState(() => getStored("userRole") === "COUNSELLOR");

  // quiet = refresh in the background without replacing the page with a skeleton
  const fetchStudent = useCallback(
    async (quiet = false) => {
      if (!id) return;
      const requestId = ++latestRequest.current;
      if (!quiet) setLoading(true);
      setError(null);
      try {
        const res: any = await studentApi.getStudent(id);
        if (requestId !== latestRequest.current) return;
        const data = res.data || res;
        setStudent(data);
        // A quiet refresh must not wipe unsaved edits, but should keep documents current.
        setFormData((prev) => (quiet ? { ...prev, documents: data.documents } : data));
      } catch (err: any) {
        if (requestId !== latestRequest.current) return;
        setError(err?.message || "Failed to load student details");
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    fetchStudent();
  }, [fetchStudent]);

  const updateField = (name: string, value: string) => setFormData((prev) => ({ ...prev, [name]: value }));

  const handleCancelEdit = () => {
    setFormData(student ?? {}); // discard unsaved edits
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!id) return;
    setSaving(true);
    try {
      await studentApi.updateStudent(id, formData);
      setStudent(formData);
      setIsEditing(false);
      toast.success("Changes saved");
    } catch (err) {
      console.error("Failed to update student", err);
      toast.error("Failed to save changes");
    } finally {
      setSaving(false);
    }
  };

  const handleStageUpdate = async (newStage: string) => {
    if (!id) return;
    setUpdatingStage(true);
    try {
      const res: any = await studentApi.updateStudentStage(id, { stage: newStage });
      const updated = res.data || res;
      setStudent(updated);
      setFormData((prev) => (isEditing ? { ...prev, pipelineStage: updated.pipelineStage, stage: updated.stage, stageHistory: updated.stageHistory } : updated));
      toast.success(`Stage updated to ${newStage}`);
    } catch (err) {
      console.error("Failed to update stage", err);
      toast.error("Failed to update stage");
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleAddNote = async (note: string) => {
    if (!id || !student) return;
    try {
      const updatedNotes = [...(student.notes || []), note];
      await studentApi.updateStudent(id, { notes: updatedNotes });
      setStudent({ ...student, notes: updatedNotes });
      setFormData((prev) => ({ ...prev, notes: updatedNotes }));
      toast.success("Note added");
    } catch (err) {
      console.error("Failed to add note", err);
      toast.error("Failed to add note");
    }
  };

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (index + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    setActiveTab(TABS[next].id);
    document.getElementById(`tab-${TABS[next].id}`)?.focus();
  };

  const backLink = (
    <Link
      to="/leads"
      className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)] hover:text-[var(--ink)]"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to leads
    </Link>
  );

  if (loading) {
    return (
      <div className="gx-root mx-auto max-w-6xl space-y-6" aria-busy="true" role="status" aria-label="Loading student details">
        {styleBlock}
        {backLink}
        <div className="h-60 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
        <div className="h-96 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
      </div>
    );
  }

  if (error || !student) {
    return (
      <div className="gx-root mx-auto max-w-6xl space-y-6 text-[var(--ink)]">
        {styleBlock}
        {backLink}
        <div role="alert" className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="gx-display text-2xl font-medium">{error ? "Student didn’t load" : "Student not found"}</h1>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{error || "This student may have been removed, or the link is incorrect."}</p>
          </div>
          {error && (
            <button type="button" onClick={() => fetchStudent()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]">
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const currentStage = student.pipelineStage || student.stage || "New";
  const stageOptions = STAGES.includes(currentStage) ? STAGES : [currentStage, ...STAGES];
  const whatsappNumber = String(student.phone || "").replace(/\D/g, "");

  return (
    <div className="gx-root mx-auto max-w-6xl space-y-6 text-[var(--ink)]">
      {styleBlock}
      {backLink}

      {/* Header */}
      <section aria-labelledby="student-name" className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
        <div className="relative h-24 overflow-hidden bg-[var(--ink)]">
          <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/40 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-[var(--amber)]/15 blur-3xl" aria-hidden="true" />
        </div>
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <span className="grid h-20 w-20 place-items-center rounded-3xl bg-white p-1.5 shadow-lg" aria-hidden="true">
              <span className="gx-display grid h-full w-full place-items-center rounded-[18px] bg-[var(--teal-tint)] text-2xl font-medium text-[var(--teal)]">
                {initials(student.name)}
              </span>
            </span>
            <div className="mb-1 flex flex-wrap items-center gap-3">
              {whatsappNumber ? (
                <a
                  href={`https://wa.me/${whatsappNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--teal)] bg-white px-5 text-sm font-semibold text-[var(--teal)] transition hover:bg-[var(--teal-tint)]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
                </a>
              ) : (
                <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--line)] px-5 text-sm font-semibold text-[var(--ink-soft)]">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" /> No phone number
                </span>
              )}
              {isCounsellor &&
                (isEditing ? (
                  <>
                    <button type="button" onClick={handleCancelEdit} disabled={saving} className="min-h-11 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60">
                      Cancel
                    </button>
                    <button type="button" onClick={handleSave} disabled={saving} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-70">
                      {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      {saving ? "Saving…" : "Save changes"}
                    </button>
                  </>
                ) : (
                  <button type="button" onClick={() => setIsEditing(true)} className="min-h-11 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[#263653]">
                    Edit details
                  </button>
                ))}
            </div>
          </div>

          {isEditing ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-name" className="text-xs font-semibold text-[var(--ink-soft)]">Name</label>
                <SmoothInput id="edit-name" type="text" value={formData.name || ""} onChange={(e) => updateField("name", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="edit-email" className="text-xs font-semibold text-[var(--ink-soft)]">Email</label>
                <SmoothInput id="edit-email" type="email" value={formData.email || ""} onChange={(e) => updateField("email", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="edit-phone" className="text-xs font-semibold text-[var(--ink-soft)]">Phone</label>
                <SmoothInput id="edit-phone" type="tel" value={formData.phone || ""} onChange={(e) => updateField("phone", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="edit-country" className="text-xs font-semibold text-[var(--ink-soft)]">Country</label>
                <SmoothInput id="edit-country" type="text" value={formData.country || ""} onChange={(e) => updateField("country", e.target.value)} className={inputClass} />
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 id="student-name" className="gx-display text-3xl font-medium sm:text-4xl">{student.name}</h1>
                {student.gxId && <span className="rounded-full bg-[var(--paper)] px-3 py-1 font-mono text-xs font-semibold">{student.gxId}</span>}
              </div>
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--ink-soft)]">
                <li className="inline-flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                  {student.email ? <a href={`mailto:${student.email}`} className="hover:underline">{student.email}</a> : "N/A"}
                </li>
                <li className="inline-flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
                  {student.phone ? <a href={`tel:${student.phone}`} className="tabular-nums hover:underline">{student.phone}</a> : "N/A"}
                </li>
                <li className="inline-flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" /> {student.country || "N/A"}
                </li>
                <li className="inline-flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" /> Applied {formatDate(student.createdAt)}
                </li>
              </ul>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <label htmlFor="stage-select" className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">Pipeline stage</label>
            <div className="flex items-center gap-2">
              <select
                id="stage-select"
                value={currentStage}
                disabled={updatingStage}
                onChange={(e) => handleStageUpdate(e.target.value)}
                className="min-h-11 rounded-full border-0 bg-[var(--teal-tint)] px-4 text-sm font-semibold text-[var(--teal)] outline-none disabled:cursor-wait disabled:opacity-60"
              >
                {stageOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {updatingStage && <Loader2 className="h-4 w-4 animate-spin text-[var(--teal)]" aria-label="Updating stage" />}
            </div>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <section className="rounded-3xl border border-[var(--line)] bg-white">
        <div className="overflow-x-auto border-b border-[var(--line)] px-3 sm:px-6">
          <div role="tablist" aria-label="Student sections" className="flex min-w-max gap-1">
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => onTabKeyDown(e, index)}
                  className={`min-h-12 border-b-2 px-4 text-sm font-semibold transition-colors ${
                    selected ? "border-[var(--teal)] text-[var(--teal)]" : "border-transparent text-[var(--ink-soft)] hover:text-[var(--ink)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div role="tabpanel" id={`panel-${activeTab}`} aria-labelledby={`tab-${activeTab}`} tabIndex={0} className="p-6 sm:p-8">
          {activeTab === "overview" && <OverviewTab student={student} isEditing={isEditing} formData={formData} onChange={updateField} onAddNote={handleAddNote} />}
          {activeTab === "academic" && <AcademicTab student={student} isEditing={isEditing} formData={formData} onChange={updateField} />}
          {activeTab === "documents" && <DocumentsTab student={student} studentId={id || ""} onRefresh={() => fetchStudent(true)} />}
          {activeTab === "communication" && <CommunicationTab student={student} />}
          {activeTab === "application" && <ApplicationTab student={student} />}
        </div>
      </section>
    </div>
  );
}

function OverviewTab({
  student,
  isEditing,
  formData,
  onChange,
  onAddNote,
}: {
  student: Student;
  isEditing: boolean;
  formData: Student;
  onChange: (name: string, value: string) => void;
  onAddNote: (note: string) => void;
}) {
  const uniqueId = useId();
  const [newNote, setNewNote] = useState("");
  const [isNoteOpen, setIsNoteOpen] = useState(false);

  const closeNotePopover = () => {
    setNewNote("");
    setIsNoteOpen(false);
  };

  const notes: string[] = student.notes || [];

  return (
    <div className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2">
        <section aria-labelledby="lead-info-title" className="rounded-2xl border border-[var(--line)] p-6">
          <h2 id="lead-info-title" className="gx-display text-xl font-medium">Lead information</h2>
          <div className="mt-5">
            <FieldGroup isEditing={isEditing}>
              {OVERVIEW_FIELDS.map((f) => (
                <Field key={f.name} field={f} student={student} formData={formData} isEditing={isEditing} onChange={onChange} />
              ))}
            </FieldGroup>
          </div>
        </section>

        <section aria-labelledby="team-title" className="rounded-2xl bg-[var(--paper)] p-6">
          <h2 id="team-title" className="gx-display text-xl font-medium">Assigned team</h2>
          <div className="mt-5 flex items-center gap-3 rounded-2xl bg-white p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold text-[var(--teal)]" aria-hidden="true">
              {student.assignedAgent?.name ? student.assignedAgent.name[0].toUpperCase() : "A"}
            </span>
            <div>
              <p className="text-sm font-semibold">{student.assignedAgent?.name || "Assigned agent"}</p>
              <p className="text-xs text-[var(--ink-soft)]">Primary agent</p>
            </div>
          </div>
        </section>
      </div>

      <section aria-labelledby="notes-title">
        <h2 id="notes-title" className="gx-display text-xl font-medium">Notes</h2>
        {notes.length > 0 ? (
          <ul className="mt-4 space-y-3">
            {notes.map((note, idx) => (
              <li key={idx} className="whitespace-pre-wrap break-words rounded-2xl bg-[var(--paper)] p-4 text-sm leading-6">{note}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper)] p-5 text-center text-sm text-[var(--ink-soft)]">
            No notes have been added for this student yet.
          </p>
        )}

        <div className="mt-4">
          <MorphingPopover transition={{ type: "spring", bounce: 0.05, duration: 0.3 }} open={isNoteOpen} onOpenChange={setIsNoteOpen}>
            <MorphingPopoverTrigger className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--teal)] bg-white px-5 text-[var(--teal)] transition-colors hover:bg-[var(--teal-tint)]">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <motion.span layoutId={`popover-label-${uniqueId}`} className="text-sm font-semibold">
                Add note
              </motion.span>
            </MorphingPopoverTrigger>
            <MorphingPopoverContent className="rounded-2xl border border-[var(--line)] bg-white p-0 shadow-2xl">
              <div className="h-[220px] w-[min(364px,calc(100vw-3rem))]">
                <form
                  className="flex h-full flex-col"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newNote.trim()) {
                      onAddNote(newNote.trim());
                      closeNotePopover();
                    }
                  }}
                >
                  <motion.span
                    layoutId={`popover-label-${uniqueId}`}
                    aria-hidden="true"
                    style={{ opacity: newNote ? 0 : 1 }}
                    className="pointer-events-none absolute left-4 top-3 select-none text-sm text-[var(--ink-soft)]"
                  >
                    Write a note
                  </motion.span>
                  <textarea
                    aria-label="Note"
                    className="h-full w-full resize-none rounded-t-2xl bg-transparent px-4 py-3 text-sm text-[var(--ink)] outline-none"
                    autoFocus
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                  />
                  <div className="flex items-center justify-between border-t border-[var(--line)] p-3">
                    <button type="button" onClick={closeNotePopover} aria-label="Close note editor" className="grid h-11 w-11 place-items-center rounded-full text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="submit" disabled={!newNote.trim()} className="min-h-11 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-50">
                      Add note
                    </button>
                  </div>
                </form>
              </div>
            </MorphingPopoverContent>
          </MorphingPopover>
        </div>
      </section>
    </div>
  );
}

function AcademicTab({
  student,
  isEditing,
  formData,
  onChange,
}: {
  student: Student;
  isEditing: boolean;
  formData: Student;
  onChange: (name: string, value: string) => void;
}) {
  return (
    <div className="space-y-8">
      <div className="grid gap-6 md:grid-cols-2">
        {ACADEMIC_SECTIONS.map((section) => (
          <section key={section.title} aria-label={section.title} className="rounded-2xl border border-[var(--line)] p-6">
            <h2 className="gx-display text-xl font-medium">{section.title}</h2>
            <div className="mt-5">
              <FieldGroup isEditing={isEditing}>
                {section.fields.map((f) => (
                  <Field key={f.name} field={f} student={student} formData={formData} isEditing={isEditing} onChange={onChange} />
                ))}
              </FieldGroup>
            </div>
          </section>
        ))}
      </div>

      <section aria-labelledby="tests-title">
        <h2 id="tests-title" className="gx-display text-xl font-medium">Standardized tests</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {TEST_FIELDS.map((f) => (
            <div key={f.name} className="rounded-2xl bg-[var(--paper)] p-5">
              {isEditing ? (
                <Field field={f} student={student} formData={formData} isEditing onChange={onChange} />
              ) : (
                <dl>
                  <dt className="text-xs font-semibold text-[var(--ink-soft)]">{f.label}</dt>
                  <dd className="gx-display mt-1 text-2xl font-medium">{fieldValue(student, f) || f.empty}</dd>
                </dl>
              )}
            </div>
          ))}
          <div className="rounded-2xl bg-[var(--paper)] p-5">
            <p className="text-xs font-semibold text-[var(--ink-soft)]">Other tests</p>
            <p className="gx-display mt-1 text-2xl font-medium">N/A</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function DocumentsTab({ student, studentId, onRefresh }: { student: Student; studentId: string; onRefresh: () => void }) {
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
  const [requestingDoc, setRequestingDoc] = useState<string | null>(null);
  const [showCustomUpload, setShowCustomUpload] = useState(false);
  const [customDocName, setCustomDocName] = useState("");
  const [customDocFile, setCustomDocFile] = useState<File | null>(null);

  const existingDocs: any[] = student.documents || [];
  // Standard documents plus any custom ones already uploaded
  const mergedDocs = [...INITIAL_DOCS];
  existingDocs.forEach((doc) => {
    if (!mergedDocs.find((d) => d.name === doc.name)) mergedDocs.push({ name: doc.name, type: doc.type || "OTHER" });
  });

  const getDocStatus = (name: string) => {
    const existing = existingDocs.find((d) => d.name === name);
    return existing ? { uploaded: true, date: existing.createdAt as string } : { uploaded: false, date: "" };
  };

  const standardUploaded = INITIAL_DOCS.filter((d) => getDocStatus(d.name).uploaded).length;
  const progress = Math.round((standardUploaded / INITIAL_DOCS.length) * 100);

  const handleUpload = async (docName: string, docType: string, file: File): Promise<boolean> => {
    setUploadingDoc(docName);
    try {
      const form = new FormData();
      form.append("name", docName);
      form.append("type", docType);
      form.append("visibility", "Student"); // Default visibility
      form.append("file", file);
      await studentApi.uploadDocument(studentId, form);
      toast.success(`${docName} uploaded`);
      onRefresh(); // refresh in place, with no full page reload
      return true;
    } catch (err) {
      console.error("Upload failed", err);
      toast.error("Failed to upload document");
      return false;
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleRequest = async (docName: string) => {
    setRequestingDoc(docName);
    try {
      await studentApi.requestDocument(studentId, { documentName: docName });
      toast.success(`Requested ${docName}`);
    } catch (err) {
      console.error("Request failed", err);
      toast.error("Failed to request document");
    } finally {
      setRequestingDoc(null);
    }
  };

  const submitCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (!customDocName.trim() || !customDocFile) return;
    const ok = await handleUpload(customDocName.trim(), "OTHER", customDocFile);
    if (ok) {
      setShowCustomUpload(false);
      setCustomDocName("");
      setCustomDocFile(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[var(--paper)] p-5">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold">Standard documents</p>
          <p className="text-sm tabular-nums text-[var(--ink-soft)]">{standardUploaded} of {INITIAL_DOCS.length} uploaded</p>
        </div>
        <div role="progressbar" aria-label="Standard documents uploaded" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 w-full overflow-hidden rounded-full bg-white">
          <div className="h-full rounded-full bg-[var(--teal)] motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {mergedDocs.map((doc, index) => {
          const { uploaded, date } = getDocStatus(doc.name);
          const isUploading = uploadingDoc === doc.name;
          return (
            <li key={doc.name} className="rounded-2xl border border-[var(--line)] p-5 transition-colors hover:border-[var(--teal)]/50">
              <div className="flex items-start justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${uploaded ? "bg-[var(--teal-tint)] text-[var(--teal)]" : "bg-[#FDF3DC] text-[#8A5A00]"}`}>
                  {uploaded ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
                  {uploaded ? "Uploaded" : "Missing"}
                </span>
              </div>
              <p className="mt-4 text-sm font-semibold">{doc.name}</p>
              <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{uploaded ? `Added ${formatDate(date)}` : "Standard admission requirement"}</p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {!uploaded && (
                  <button
                    type="button"
                    onClick={() => handleRequest(doc.name)}
                    disabled={requestingDoc === doc.name}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[var(--line)] px-4 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:opacity-60"
                  >
                    {requestingDoc === doc.name ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Bell className="h-4 w-4" aria-hidden="true" />}
                    {requestingDoc === doc.name ? "Sending…" : "Request"}
                  </button>
                )}
                <div className="flex-1">
                  <input
                    type="file"
                    id={`upload-${index}`}
                    className="peer sr-only"
                    disabled={isUploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = ""; // lets the same file be chosen again
                      if (file) handleUpload(doc.name, doc.type, file);
                    }}
                  />
                  <label
                    htmlFor={`upload-${index}`}
                    className={`inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--teal)] peer-disabled:cursor-wait peer-disabled:opacity-60 ${
                      uploaded ? "border border-[var(--line)] hover:border-[var(--ink)]/40" : "bg-[var(--teal)] text-white hover:bg-[#0B5C56]"
                    }`}
                  >
                    {isUploading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
                    {isUploading ? "Uploading…" : uploaded ? "Replace" : "Upload"}
                  </label>
                </div>
              </div>
            </li>
          );
        })}

        <li className="flex min-h-[200px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--line)] p-5 transition-colors hover:border-[var(--teal)]/50">
          {showCustomUpload ? (
            <form onSubmit={submitCustom} className="w-full space-y-3">
              <div>
                <label htmlFor="custom-doc-name" className="text-xs font-semibold text-[var(--ink-soft)]">Document name</label>
                <SmoothInput id="custom-doc-name" type="text" value={customDocName} onChange={(e) => setCustomDocName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label htmlFor="custom-doc-file" className="text-xs font-semibold text-[var(--ink-soft)]">File</label>
                <input
                  id="custom-doc-file"
                  type="file"
                  onChange={(e) => setCustomDocFile(e.target.files?.[0] ?? null)}
                  className="mt-1.5 block w-full text-sm file:mr-3 file:min-h-11 file:rounded-full file:border-0 file:bg-[var(--paper)] file:px-4 file:text-sm file:font-semibold file:text-[var(--ink)] hover:file:bg-[var(--teal-tint)]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!!uploadingDoc}
                  onClick={() => {
                    setShowCustomUpload(false);
                    setCustomDocName("");
                    setCustomDocFile(null);
                  }}
                  className="min-h-11 flex-1 rounded-full border border-[var(--line)] px-4 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:opacity-60"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!customDocName.trim() || !customDocFile || !!uploadingDoc}
                  className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-4 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {uploadingDoc && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {uploadingDoc ? "Uploading…" : "Upload"}
                </button>
              </div>
            </form>
          ) : (
            <button type="button" onClick={() => setShowCustomUpload(true)} className="flex min-h-11 flex-col items-center justify-center gap-2 text-[var(--ink-soft)] transition hover:text-[var(--teal)]">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--paper)]">
                <Plus className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold">Add custom document</span>
            </button>
          )}
        </li>
      </ul>
    </div>
  );
}

function CommunicationTab({ student }: { student: Student }) {
  const [messages, setMessages] = useState<any[]>(student.messages || []);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight; // keep the newest message in view
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = newMessage.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await studentApi.sendMessage(student._id || student.id, { text });
      const role = getStored("userRole");
      setMessages((prev) => [
        ...prev,
        {
          sender: role === "ADMIN" ? "admin" : "agent",
          senderRole: role || "COUNSELLOR",
          senderName: getStored("userName") || "Me",
          content: text,
          text,
          timestamp: new Date().toISOString(),
        },
      ]);
      setNewMessage("");
    } catch (err) {
      console.error("Failed to send message", err);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div ref={listRef} role="log" aria-live="polite" aria-label="Messages" className="h-96 space-y-4 overflow-y-auto rounded-2xl bg-[var(--paper)] p-4 sm:p-5">
        {messages.length > 0 ? (
          messages.map((msg, idx) => {
            const isStudent = msg.sender === "student";
            return (
              <div key={idx} className={`flex ${isStudent ? "justify-start" : "justify-end"}`}>
                <div className={`flex max-w-[85%] gap-3 sm:max-w-[70%] ${isStudent ? "" : "flex-row-reverse"}`}>
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${isStudent ? "bg-white text-[var(--ink-soft)]" : "bg-[var(--teal)] text-white"}`}
                    aria-hidden="true"
                  >
                    {isStudent ? "S" : msg.senderName ? msg.senderName[0].toUpperCase() : "A"}
                  </span>
                  <div className={`flex min-w-0 flex-col ${isStudent ? "" : "items-end"}`}>
                    <div className={`rounded-2xl px-4 py-3 ${isStudent ? "border border-[var(--line)] bg-white" : "bg-[var(--ink)] text-white"}`}>
                      <p className="whitespace-pre-wrap break-words text-sm leading-6">{msg.text || msg.content || msg.message}</p>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-soft)]">{formatDateTime(msg.timestamp)}</p>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-[var(--teal)]">
              <MessageCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="gx-display mt-4 text-lg font-medium">No messages yet</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">Start the conversation below.</p>
          </div>
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <SmoothInput
          type="text"
          aria-label="Type your message"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder="Type your message"
          className="block min-h-11 flex-1 rounded-xl border border-[var(--line)] bg-white px-4 py-2 text-sm text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
        />
        <button type="submit" disabled={sending || !newMessage.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-60">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
          {sending ? "Sending…" : "Send"}
        </button>
      </form>
    </div>
  );
}

function ApplicationTab({ student }: { student: Student }) {
  const timeline: { status: string; date: string; comment?: string }[] =
    student.stageHistory?.map((entry: any) => ({
      status: entry.stage,
      date: formatDate(entry.timestamp),
      comment: entry.comment,
    })) || [{ status: student.pipelineStage || "Lead Created", date: student.createdAt ? formatDate(student.createdAt) : "Today" }];

  return (
    <div className="space-y-8">
      <section aria-labelledby="timeline-title">
        <h2 id="timeline-title" className="gx-display text-xl font-medium">Application timeline</h2>
        <ol className="mt-6">
          {timeline.map((item, index) => {
            const isLast = index === timeline.length - 1;
            return (
              <li key={index} className="flex gap-4">
                <div className="flex flex-col items-center">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${isLast ? "bg-[var(--teal)] text-white ring-4 ring-[var(--teal-tint)]" : "bg-[var(--teal-tint)] text-[var(--teal)]"}`}>
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {!isLast && <span className="my-1 w-0.5 flex-1 bg-[var(--teal-tint)]" aria-hidden="true" />}
                </div>
                <div className={`min-w-0 flex-1 ${isLast ? "" : "pb-8"}`}>
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {item.status}
                    {isLast && <span className="rounded-full bg-[var(--teal-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--teal)]">Current</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{item.date}</p>
                  {item.comment && <p className="mt-2 break-words rounded-xl bg-[var(--paper)] px-3 py-2 text-sm leading-6">{item.comment}</p>}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="applications-title">
        <h2 id="applications-title" className="gx-display text-xl font-medium">University applications</h2>
        <p className="mt-4 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper)] p-6 text-center text-sm text-[var(--ink-soft)]">
          No applications submitted yet.
        </p>
      </section>
    </div>
  );
}