import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Download,
  File as FileIcon,
  FileText,
  Loader2,
  MessageSquare,
  Search,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { DocumentPreviewModal } from "../components/modals/DocumentPreviewModal";
import { documentApi, adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type Tab = "student" | "company";
type DeleteTarget = { kind: Tab; id: string; name: string } | null;

const fieldClass =
  "mt-2 block w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-[15px] font-normal text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10";
const ghostBtn = "min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]";
const primaryBtn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-60";
const pillBtn = "inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--ink)]/20 px-4 text-sm font-semibold transition hover:border-[var(--ink)]";
const iconBtn = "grid h-9 w-9 place-items-center rounded-full text-[var(--ink-soft)] transition";

const documentTypes = ["Passport", "Transcript", "Offer Letter", "Resume", "IELTS / TOEFL Scorecard", "Financial Proof", "LOR / SOP", "Other"];
const companyTypes = ["General", "Policy", "Legal", "Marketing", "Training"];

function statusMeta(status: string) {
  if (status === "Approved") return { label: "Approved", Icon: CheckCircle2, cls: "bg-[var(--teal-tint)] text-[var(--teal)]" };
  if (status === "Rejected") return { label: "Rejected", Icon: AlertCircle, cls: "bg-rose-50 text-rose-700" };
  return { label: "Under review", Icon: Clock, cls: "bg-amber-50 text-amber-800" };
}

function initials(name?: string) {
  return (name || "").split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
}

function formatDate(value?: string) {
  if (!value) return "-";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "-" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function StatusBadge({ status }: { status: string }) {
  const { label, Icon, cls } = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

/* Shared dialog shell: navy header, Escape + backdrop close, same look as the landing page modal */
function Dialog({ title, description, onClose, busy = false, children }: { title: string; description?: string; onClose: () => void; busy?: boolean; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const titleId = useId();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="my-auto w-full max-w-lg overflow-hidden rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
      >
        <div className="relative overflow-hidden bg-[var(--ink)] px-6 py-6 text-white sm:px-8">
          <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/35 blur-3xl" />
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white">
            <X className="h-5 w-5" />
          </button>
          <h2 id={titleId} className="gx-display relative pr-10 text-2xl font-medium sm:text-3xl">{title}</h2>
          {description && <p className="relative mt-2 max-w-md text-sm leading-6 text-white/70">{description}</p>}
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-6 sm:px-8 sm:py-7">{children}</div>
      </motion.section>
    </motion.div>
  );
}

function ErrorNote({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
      {message}
    </p>
  ) : null;
}

function FileDrop({ file, onChange, label }: { file: File | null; onChange: (f: File | null) => void; label: string }) {
  return (
    <div className="text-sm font-semibold">
      {label}
      <label className="relative mt-2 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--line)] bg-[var(--paper)]/50 px-4 py-6 text-center transition hover:border-[var(--teal)] focus-within:border-[var(--teal)] focus-within:ring-4 focus-within:ring-[var(--teal)]/10">
        <input required type="file" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(e) => onChange(e.target.files?.[0] || null)} />
        <Upload className="h-6 w-6 text-[var(--teal)]" />
        <p className="mt-2 break-all text-sm font-medium text-[var(--ink)]">{file ? file.name : "Choose a file or drop it here"}</p>
        {file && <p className="mt-1 text-xs font-normal text-[var(--ink-soft)]">{(file.size / 1024 / 1024).toFixed(2)} MB</p>}
      </label>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof FileText; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="gx-display mt-5 text-2xl font-medium">{title}</h3>
      <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">{text}</p>
    </div>
  );
}

export function DocumentsPage() {
  const role = localStorage.getItem("userRole") || "ADMIN";
  const isAdmin = role === "ADMIN";
  const [activeTab, setActiveTab] = useState<Tab>("student");

  // Student docs
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [previewDoc, setPreviewDoc] = useState<{ name: string; student: string } | null>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Review dialog
  const [reviewModal, setReviewModal] = useState<{ docId: string; status: "Approved" | "Rejected"; docName: string; studentName: string } | null>(null);
  const [reviewComments, setReviewComments] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");

  // Company docs
  const [companyDocs, setCompanyDocs] = useState<any[]>([]);
  const [loadingCompanyDocs, setLoadingCompanyDocs] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadData, setUploadData] = useState({ name: "", description: "", type: "General" });
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  // Student doc upload (admin)
  const [showStudentDocModal, setShowStudentDocModal] = useState(false);
  const [studentList, setStudentList] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [studentFile, setStudentFile] = useState<File | null>(null);
  const [studentDocData, setStudentDocData] = useState({ type: "Passport", name: "" });
  const [uploadingStudentDoc, setUploadingStudentDoc] = useState(false);
  const [studentDocError, setStudentDocError] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (activeTab === "student") fetchDocuments();
    else fetchCompanyDocuments();
  }, [activeTab]);

  const fetchStudentList = async () => {
    try {
      const res: any = await adminApi.students.list();
      const raw = res.data?.students || res.students || res.data || [];
      setStudentList(Array.isArray(raw) ? raw : []);
    } catch (err) {
      console.error("Failed to fetch student list", err);
      toast.error("We couldn't load the student list.");
    }
  };

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res: any = await documentApi.list();
      const rawDocs = res.data || res;
      setDocuments(
        rawDocs.map((doc: any) => ({
          id: doc._id || doc.id,
          studentName: doc.student?.name || "Unknown",
          documentType: doc.name || doc.type || "Document",
          uploadedDate: formatDate(doc.createdAt),
          status: doc.status || "Pending",
        })),
      );
    } catch (err) {
      console.error("Failed to fetch documents:", err);
      toast.error("We couldn't load documents. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fetchCompanyDocuments = async () => {
    setLoadingCompanyDocs(true);
    try {
      const res: any = await adminApi.companyDocuments.list();
      setCompanyDocs(Array.isArray(res.data) ? res.data : Array.isArray(res) ? res : []);
    } catch (err) {
      console.error("Failed to fetch company documents:", err);
      toast.error("We couldn't load company documents. Please try again.");
    } finally {
      setLoadingCompanyDocs(false);
    }
  };

  // TODO: these two handlers were called but never defined in the original file. Wire them to your API.
  const handleDownload = (name: string) => {
    toast.info(`Download for "${name}" isn't connected yet.`);
  };
  const handleViewCompanyDoc = (id: string) => {
    toast.info("Viewing company documents isn't connected yet.");
    console.warn("handleViewCompanyDoc not implemented for", id);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      // Note: the original deleted student documents through companyDocuments.delete. Check that this is the right endpoint.
      await adminApi.companyDocuments.delete(deleteTarget.id);
      toast.success("Document deleted.");
      setDeleteTarget(null);
      if (deleteTarget.kind === "company") await fetchCompanyDocuments();
      else await fetchDocuments();
    } catch (err: any) {
      console.error("Failed to delete document:", err);
      toast.error(err.message || "We couldn't delete this document. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const handleUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadError("Choose a file to upload.");
      return;
    }
    setUploading(true);
    setUploadError("");
    const formData = new FormData();
    formData.append("file", file);
    if (uploadData.name.trim()) formData.append("name", uploadData.name.trim());
    if (uploadData.description.trim()) formData.append("description", uploadData.description.trim());
    if (uploadData.type.trim()) formData.append("type", uploadData.type.trim());
    try {
      await adminApi.companyDocuments.upload(formData);
      toast.success("Document uploaded.");
      setShowUploadModal(false);
      setFile(null);
      setUploadData({ name: "", description: "", type: "General" });
      fetchCompanyDocuments();
    } catch (err: any) {
      console.error("Failed to upload document", err);
      setUploadError(err.message || "We couldn't upload this document. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const openStudentUpload = () => {
    setStudentDocError("");
    setStudentFile(null);
    setSelectedStudentId("");
    setStudentDocData({ type: "Passport", name: "" });
    setShowStudentDocModal(true);
    if (studentList.length === 0) fetchStudentList();
  };

  const handleStudentDocUploadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId) {
      setStudentDocError("Choose the student this document belongs to.");
      return;
    }
    if (!studentFile) {
      setStudentDocError("Choose a file to upload.");
      return;
    }
    setUploadingStudentDoc(true);
    setStudentDocError("");
    const formData = new FormData();
    formData.append("file", studentFile);
    formData.append("studentId", selectedStudentId);
    formData.append("type", studentDocData.type);
    if (studentDocData.name.trim()) formData.append("name", studentDocData.name.trim());
    try {
      await documentApi.upload(formData);
      toast.success("Document uploaded.");
      setShowStudentDocModal(false);
      fetchDocuments();
    } catch (err: any) {
      console.error("Failed to upload student document", err);
      setStudentDocError(err.message || "We couldn't upload this document. Please try again.");
    } finally {
      setUploadingStudentDoc(false);
    }
  };

  const openReview = (doc: any, status: "Approved" | "Rejected") => {
    setStatusError("");
    setReviewComments("");
    setReviewModal({ docId: doc.id, status, docName: doc.documentType, studentName: doc.studentName });
  };

  const handleStatusSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!reviewModal) return;
    setUpdatingStatus(true);
    setStatusError("");
    try {
      await documentApi.updateStatus(reviewModal.docId, { status: reviewModal.status, comments: reviewComments.trim() || undefined });
      toast.success(reviewModal.status === "Approved" ? "Document approved." : "Document rejected.");
      setReviewModal(null);
      setReviewComments("");
      fetchDocuments();
    } catch (err: any) {
      console.error("Failed to update document status", err);
      setStatusError(err.message || "We couldn't update this document. Please try again.");
    } finally {
      setUpdatingStatus(false);
    }
  };

  const stats = {
    total: documents.length,
    underReview: documents.filter((d) => d.status !== "Approved" && d.status !== "Rejected").length,
    approved: documents.filter((d) => d.status === "Approved").length,
    rejected: documents.filter((d) => d.status === "Rejected").length,
  };

  // The old filter compared "pending" with "under-review", so "Under review" never matched anything.
  const filteredDocuments = documents.filter((doc) => {
    const term = searchTerm.toLowerCase();
    const matchesSearch = doc.studentName.toLowerCase().includes(term) || doc.documentType.toLowerCase().includes(term);
    const bucket = doc.status === "Approved" ? "approved" : doc.status === "Rejected" ? "rejected" : "under-review";
    return matchesSearch && (filterStatus === "all" || bucket === filterStatus);
  });
  const isFiltering = searchTerm.trim() !== "" || filterStatus !== "all";

  const statCards = [
    { label: "Total documents", value: stats.total, icon: FileText },
    { label: "Under review", value: stats.underReview, icon: Clock },
    { label: "Approved", value: stats.approved, icon: CheckCircle2 },
    { label: "Rejected", value: stats.rejected, icon: AlertCircle },
  ];

  const StudentActions = ({ doc }: { doc: any }) => (
    <div className="flex items-center justify-end gap-1.5">
      {isAdmin && (
        <>
          <button type="button" onClick={() => openReview(doc, "Approved")} aria-label={`Approve ${doc.documentType}`} title="Approve" className={`${iconBtn} hover:bg-[var(--teal-tint)] hover:text-[var(--teal)]`}>
            <Check className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => openReview(doc, "Rejected")} aria-label={`Reject ${doc.documentType}`} title="Reject" className={`${iconBtn} hover:bg-rose-50 hover:text-rose-600`}>
            <XCircle className="h-4 w-4" />
          </button>
        </>
      )}
      <button type="button" onClick={() => setPreviewDoc({ name: doc.documentType, student: doc.studentName })} className={pillBtn}>
        Preview
      </button>
      <button type="button" onClick={() => handleDownload(doc.documentType)} aria-label={`Download ${doc.documentType}`} title="Download" className={`${iconBtn} hover:bg-[var(--paper)] hover:text-[var(--ink)]`}>
        <Download className="h-4 w-4" />
      </button>
      {isAdmin && (
        <button type="button" onClick={() => setDeleteTarget({ kind: "student", id: doc.id, name: doc.documentType })} aria-label={`Delete ${doc.documentType}`} title="Delete" className={`${iconBtn} hover:bg-rose-50 hover:text-rose-600`}>
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const CompanyActions = ({ doc }: { doc: any }) => {
    const name = doc.name || doc.originalName || "this document";
    return (
      <div className="flex items-center justify-end gap-1.5">
        <button type="button" onClick={() => handleViewCompanyDoc(doc._id || doc.id)} className={pillBtn}>
          View
        </button>
        <button type="button" onClick={() => setDeleteTarget({ kind: "company", id: doc._id || doc.id, name })} aria-label={`Delete ${name}`} title="Delete" className={`${iconBtn} hover:bg-rose-50 hover:text-rose-600`}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  };

  const skeletonRows = (cols: number) =>
    Array.from({ length: 4 }).map((_, row) => (
      <tr key={`sk-${row}`}>
        {Array.from({ length: cols }).map((_, cell) => (
          <td key={cell} className="px-5 py-4">
            <div className="h-4 w-3/5 animate-pulse rounded-full bg-[var(--paper)]" />
          </td>
        ))}
      </tr>
    ));

  const th = "px-5 py-3.5 text-left text-xs font-semibold text-[var(--ink-soft)]";

  return (
    <div className="gx-app min-h-full bg-[var(--paper)] p-4 text-[var(--ink)] antialiased sm:p-6 lg:p-8">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-app { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-app :focus-visible { outline:3px solid var(--teal); outline-offset:2px; border-radius:8px; }
      `}</style>

      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Documents</h1>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Review student documents and manage your company files.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div role="tablist" aria-label="Document type" className="inline-flex rounded-full border border-[var(--line)] bg-white p-1">
              {([["student", "Student docs", User], ...(isAdmin ? [["company", "Company docs", Building2]] : [])] as [Tab, string, typeof User][]).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex min-h-9 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition ${activeTab === key ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)] hover:text-[var(--ink)]"}`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
            {activeTab === "student" && isAdmin && (
              <button type="button" onClick={openStudentUpload} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B5C56]">
                <Upload className="h-4 w-4" />
                Upload student document
              </button>
            )}
            {activeTab === "company" && (
              <button
                type="button"
                onClick={() => {
                  setUploadError("");
                  setFile(null);
                  setShowUploadModal(true);
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B5C56]"
              >
                <Upload className="h-4 w-4" />
                Upload document
              </button>
            )}
          </div>
        </div>

        {activeTab === "student" ? (
          <>
            {/* Stats */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {statCards.map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className="gx-display mt-4 text-3xl font-medium">{value}</p>
                  <p className="mt-1 text-sm text-[var(--ink-soft)]">{label}</p>
                </div>
              ))}
            </div>

            {/* Table card */}
            <div className="mt-6 overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
              <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <SmoothInput
                    type="text"
                    placeholder="Search by student or document type"
                    aria-label="Search documents"
                    value={searchTerm}
                    onChange={(e: any) => setSearchTerm(e.target.value)}
                    className="w-full rounded-xl border border-[var(--line)] bg-white py-3 pl-11 pr-4 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
                  />
                </div>
                <select
                  aria-label="Filter by status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="min-h-11 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
                >
                  <option value="all">All statuses</option>
                  <option value="under-review">Under review</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="hidden overflow-x-auto md:block" aria-busy={loading}>
                <table className="w-full min-w-[820px]">
                  <thead className="bg-[var(--paper)]">
                    <tr>
                      {["Student", "Document", "Uploaded", "Status"].map((c) => <th key={c} scope="col" className={th}>{c}</th>)}
                      <th scope="col" className={`${th} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {loading && skeletonRows(5)}
                    {!loading &&
                      filteredDocuments.map((doc) => (
                        <tr key={doc.id} className="transition-colors hover:bg-[var(--paper)]/60">
                          <td className="whitespace-nowrap px-5 py-4">
                            <div className="flex items-center gap-3">
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(doc.studentName)}</span>
                              <span className="text-sm font-semibold">{doc.studentName}</span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <span className="inline-flex items-center gap-2 text-sm">
                              <FileText className="h-4 w-4 text-[var(--ink-soft)]" />
                              {doc.documentType}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{doc.uploadedDate}</td>
                          <td className="whitespace-nowrap px-5 py-4"><StatusBadge status={doc.status} /></td>
                          <td className="whitespace-nowrap px-5 py-4"><StudentActions doc={doc} /></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-[var(--line)] md:hidden" aria-busy={loading}>
                {loading && Array.from({ length: 3 }).map((_, i) => <li key={i} className="p-4"><div className="h-4 w-1/2 animate-pulse rounded-full bg-[var(--paper)]" /><div className="mt-3 h-3 w-3/4 animate-pulse rounded-full bg-[var(--paper)]" /></li>)}
                {!loading &&
                  filteredDocuments.map((doc) => (
                    <li key={doc.id} className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(doc.studentName)}</span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{doc.studentName}</p>
                            <p className="truncate text-xs text-[var(--ink-soft)]">{doc.documentType} · {doc.uploadedDate}</p>
                          </div>
                        </div>
                        <StatusBadge status={doc.status} />
                      </div>
                      <div className="mt-3"><StudentActions doc={doc} /></div>
                    </li>
                  ))}
              </ul>

              {!loading && filteredDocuments.length === 0 && (
                <EmptyState icon={FileText} title={isFiltering ? "No documents match your search" : "No student documents yet"} text={isFiltering ? "Try a different name or document type, or clear the status filter." : "Documents uploaded by or for students will appear here for review."} />
              )}
              {!loading && filteredDocuments.length > 0 && (
                <div className="border-t border-[var(--line)] px-5 py-4 text-sm text-[var(--ink-soft)]">
                  Showing <span className="font-semibold text-[var(--ink)]">{filteredDocuments.length}</span> {filteredDocuments.length === 1 ? "document" : "documents"}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="mt-8">
            <h2 className="gx-display text-2xl font-medium">Policy and operational documents</h2>
            <div className="mt-4 overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
              <div className="hidden overflow-x-auto md:block" aria-busy={loadingCompanyDocs}>
                <table className="w-full min-w-[820px]">
                  <thead className="bg-[var(--paper)]">
                    <tr>
                      {["Document", "Type", "Uploaded by", "Date"].map((c) => <th key={c} scope="col" className={th}>{c}</th>)}
                      <th scope="col" className={`${th} text-right`}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {loadingCompanyDocs && skeletonRows(5)}
                    {!loadingCompanyDocs &&
                      companyDocs.map((doc: any) => (
                        <tr key={doc._id || doc.id} className="transition-colors hover:bg-[var(--paper)]/60">
                          <td className="px-5 py-4">
                            <div className="flex items-start gap-3">
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]"><FileIcon className="h-5 w-5" /></span>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold">{doc.name || doc.originalName || "Unnamed document"}</p>
                                {doc.description && <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-[var(--ink-soft)]">{doc.description}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4"><span className="rounded-full bg-[var(--paper)] px-3 py-1 text-xs font-semibold text-[var(--ink-soft)]">{doc.type || "General"}</span></td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <span className="grid h-7 w-7 place-items-center rounded-full bg-[var(--teal-tint)] text-[11px] font-bold text-[var(--teal)]">{initials(doc.uploadedBy?.name || "Admin")}</span>
                              <div>
                                <p className="text-sm font-medium">{doc.uploadedBy?.name || "Admin"}</p>
                                {doc.uploadedBy?.email && <p className="text-xs text-[var(--ink-soft)]">{doc.uploadedBy.email}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{formatDate(doc.createdAt)}</td>
                          <td className="whitespace-nowrap px-5 py-4"><CompanyActions doc={doc} /></td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>

              <ul className="divide-y divide-[var(--line)] md:hidden" aria-busy={loadingCompanyDocs}>
                {loadingCompanyDocs && Array.from({ length: 3 }).map((_, i) => <li key={i} className="p-4"><div className="h-4 w-1/2 animate-pulse rounded-full bg-[var(--paper)]" /></li>)}
                {!loadingCompanyDocs &&
                  companyDocs.map((doc: any) => (
                    <li key={doc._id || doc.id} className="p-4">
                      <div className="flex items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]"><FileIcon className="h-5 w-5" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{doc.name || doc.originalName || "Unnamed document"}</p>
                          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{doc.type || "General"} · {doc.uploadedBy?.name || "Admin"} · {formatDate(doc.createdAt)}</p>
                        </div>
                      </div>
                      <div className="mt-3"><CompanyActions doc={doc} /></div>
                    </li>
                  ))}
              </ul>

              {!loadingCompanyDocs && companyDocs.length === 0 && <EmptyState icon={Building2} title="No company documents yet" text="Upload policies, contracts, and training material to share them with your team." />}
            </div>
          </div>
        )}
      </div>

      <DocumentPreviewModal isOpen={previewDoc !== null} onClose={() => setPreviewDoc(null)} documentName={previewDoc?.name || ""} studentName={previewDoc?.student || ""} />

      <AnimatePresence>
        {showUploadModal && (
          <Dialog key="company-upload" title="Upload document" description="Add a document for your whole team." onClose={() => setShowUploadModal(false)} busy={uploading}>
            <ErrorNote message={uploadError} />
            <form onSubmit={handleUploadSubmit} className="space-y-5">
              <FileDrop label="File *" file={file} onChange={setFile} />
              <label className="block text-sm font-semibold">
                Document name <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                <SmoothInput type="text" className={fieldClass} placeholder="e.g. Employee handbook 2026" value={uploadData.name} onChange={(e: any) => setUploadData({ ...uploadData, name: e.target.value })} />
              </label>
              <label className="block text-sm font-semibold">
                Type
                <select className={fieldClass} value={uploadData.type} onChange={(e) => setUploadData({ ...uploadData, type: e.target.value })}>
                  {companyTypes.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Description <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                <textarea rows={3} className={`${fieldClass} resize-none`} placeholder="What's in this document?" value={uploadData.description} onChange={(e) => setUploadData({ ...uploadData, description: e.target.value })} />
              </label>
              <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setShowUploadModal(false)} disabled={uploading} className={ghostBtn}>Cancel</button>
                <button type="submit" disabled={uploading} className={primaryBtn}>
                  {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploading ? "Uploading…" : "Upload document"}
                </button>
              </div>
            </form>
          </Dialog>
        )}

        {showStudentDocModal && (
          <Dialog key="student-upload" title="Upload student document" description="Add a document directly to a student's file." onClose={() => setShowStudentDocModal(false)} busy={uploadingStudentDoc}>
            <ErrorNote message={studentDocError} />
            <form onSubmit={handleStudentDocUploadSubmit} className="space-y-5">
              <label className="block text-sm font-semibold">
                Student *
                <select required className={fieldClass} value={selectedStudentId} onChange={(e) => setSelectedStudentId(e.target.value)}>
                  <option value="">{studentList.length === 0 ? "Loading students…" : "Choose a student"}</option>
                  {studentList.map((st) => (
                    <option key={st._id || st.id} value={st._id || st.id}>
                      {st.name || st.fullName} ({st.gxId || st.phone || st.email || "No ID"})
                    </option>
                  ))}
                </select>
              </label>
              <FileDrop label="Document file *" file={studentFile} onChange={setStudentFile} />
              <label className="block text-sm font-semibold">
                Document type *
                <select className={fieldClass} value={studentDocData.type} onChange={(e) => setStudentDocData({ ...studentDocData, type: e.target.value })}>
                  {documentTypes.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">
                Display name <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                <SmoothInput type="text" className={fieldClass} placeholder="e.g. Passport scan" value={studentDocData.name} onChange={(e: any) => setStudentDocData({ ...studentDocData, name: e.target.value })} />
              </label>
              <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setShowStudentDocModal(false)} disabled={uploadingStudentDoc} className={ghostBtn}>Cancel</button>
                <button type="submit" disabled={uploadingStudentDoc} className={primaryBtn}>
                  {uploadingStudentDoc && <Loader2 className="h-4 w-4 animate-spin" />}
                  {uploadingStudentDoc ? "Uploading…" : "Upload document"}
                </button>
              </div>
            </form>
          </Dialog>
        )}

        {reviewModal && (
          <Dialog key="review" title={reviewModal.status === "Approved" ? "Approve document" : "Reject document"} description={`${reviewModal.docName} · ${reviewModal.studentName}`} onClose={() => setReviewModal(null)} busy={updatingStatus}>
            <ErrorNote message={statusError} />
            <form onSubmit={handleStatusSubmit} className="space-y-5">
              <label className="block text-sm font-semibold">
                <span className="inline-flex items-center gap-1.5"><MessageSquare className="h-4 w-4 text-[var(--teal)]" />Comments <span className="font-normal text-[var(--ink-soft)]">(optional)</span></span>
                <textarea
                  rows={3}
                  autoFocus
                  className={`${fieldClass} resize-none`}
                  placeholder={reviewModal.status === "Approved" ? "e.g. Verified against the original" : "e.g. The image is blurry. Please upload a clear copy."}
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                />
              </label>
              <div className="flex flex-col-reverse gap-3 border-t border-[var(--line)] pt-5 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setReviewModal(null)} disabled={updatingStatus} className={ghostBtn}>Cancel</button>
                <button type="submit" disabled={updatingStatus} className={`${primaryBtn} ${reviewModal.status === "Rejected" ? "!bg-rose-600 hover:!bg-rose-700" : ""}`}>
                  {updatingStatus && <Loader2 className="h-4 w-4 animate-spin" />}
                  {updatingStatus ? "Saving…" : reviewModal.status === "Approved" ? "Approve document" : "Reject document"}
                </button>
              </div>
            </form>
          </Dialog>
        )}

        {deleteTarget && (
          <Dialog key="delete" title="Delete this document?" description="This can't be undone." onClose={() => setDeleteTarget(null)} busy={deleting}>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              <span className="font-semibold text-[var(--ink)]">{deleteTarget.name}</span> will be removed permanently.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={deleting} className={ghostBtn}>Cancel</button>
              <button type="button" onClick={confirmDelete} disabled={deleting} className={`${primaryBtn} !bg-rose-600 hover:!bg-rose-700`}>
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete document
              </button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>
    </div>
  );
}