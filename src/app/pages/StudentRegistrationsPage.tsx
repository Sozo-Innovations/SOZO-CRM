import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CheckCircle2, Loader2, RefreshCw, Search, UserRoundSearch, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type Registration = {
  _id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  createdAt?: string;
  interestedCountry?: string;
  interestedProgram?: string;
  loanStatus?: string;
};

type PendingAction = { type: "approve" | "reject"; reg: Registration } | null;

function initials(name?: string) {
  return (
    (name || "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

function formatDate(value?: string) {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function StudentRegistrationsPage() {
  const reduceMotion = useReducedMotion();
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingAction>(null);
  const [reason, setReason] = useState("");

  useEffect(() => {
    fetchRegistrations();
  }, []);

  // Escape closes the confirmation dialog
  useEffect(() => {
    if (!pending) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !actionLoading) closeDialog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pending, actionLoading]);

  const fetchRegistrations = async () => {
    setLoading(true);
    try {
      const res: any = await adminApi.students.getPendingRegistrations();
      setRegistrations(res.success && res.data ? res.data : []);
    } catch (error: any) {
      toast.error(error.message || "We couldn't load registrations. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const openDialog = (type: "approve" | "reject", reg: Registration) => {
    setReason("");
    setPending({ type, reg });
  };

  const closeDialog = () => {
    setPending(null);
    setReason("");
  };

  const confirmAction = async () => {
    if (!pending) return;
    const { type, reg } = pending;
    setActionLoading(reg._id);
    try {
      const res: any = type === "approve" ? await adminApi.students.approveStudent(reg._id) : await adminApi.students.rejectStudent(reg._id, reason);
      if (res.success || res.message) {
        toast.success(type === "approve" ? "Student approved." : "Registration rejected.");
        setRegistrations((prev) => prev.filter((item) => item._id !== reg._id));
        closeDialog();
      }
    } catch (error: any) {
      toast.error(error.message || `We couldn't ${type} this student. Please try again.`);
    } finally {
      setActionLoading(null);
    }
  };

  const term = searchTerm.toLowerCase();
  const filtered = registrations.filter(
    (reg) => reg.fullName?.toLowerCase().includes(term) || reg.email?.toLowerCase().includes(term) || reg.phone?.includes(searchTerm),
  );
  const isSearching = searchTerm.trim().length > 0;

  const ActionButtons = ({ reg, compact = false }: { reg: Registration; compact?: boolean }) => (
    <div className={`flex items-center gap-2 ${compact ? "" : "justify-end"}`}>
      <button
        type="button"
        onClick={() => openDialog("reject", reg)}
        disabled={actionLoading === reg._id}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--ink)]/20 px-4 text-sm font-semibold text-[var(--ink)] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
      >
        <XCircle className="h-4 w-4" />
        Reject
      </button>
      <button
        type="button"
        onClick={() => openDialog("approve", reg)}
        disabled={actionLoading === reg._id}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56] disabled:opacity-60"
      >
        <CheckCircle2 className="h-4 w-4" />
        Approve
      </button>
    </div>
  );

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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Pending registrations</h1>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Review new student sign-ups and approve them to create their accounts.</p>
          </div>
          <button
            type="button"
            onClick={fetchRegistrations}
            disabled={loading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--ink)]/20 bg-white px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {/* Card */}
        <div className="mt-8 overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <SmoothInput
                type="text"
                placeholder="Search by name, email, or phone"
                aria-label="Search registrations"
                value={searchTerm}
                onChange={(e: any) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] bg-white py-3 pl-11 pr-4 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </div>
            <p className="inline-flex items-center gap-2 text-sm text-[var(--ink-soft)]">
              <span className="rounded-full bg-[var(--teal-tint)] px-3 py-1 text-sm font-semibold text-[var(--teal)]">{registrations.length}</span>
              waiting for review
            </p>
          </div>

          {/* Loading */}
          {loading && registrations.length === 0 && (
            <ul className="divide-y divide-[var(--line)]" aria-busy="true">
              {Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="flex items-center gap-4 p-5">
                  <div className="h-10 w-10 animate-pulse rounded-full bg-[var(--paper)]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/3 animate-pulse rounded-full bg-[var(--paper)]" />
                    <div className="h-3 w-1/2 animate-pulse rounded-full bg-[var(--paper)]" />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Empty */}
          {!(loading && registrations.length === 0) && filtered.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                {isSearching ? <UserRoundSearch className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
              </span>
              <h3 className="gx-display mt-5 text-2xl font-medium">{isSearching ? "No registrations match your search" : "You're all caught up"}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
                {isSearching ? "Try a different name, email, or phone number." : "New student registrations will appear here when they need your review."}
              </p>
            </div>
          )}

          {/* Desktop table */}
          {filtered.length > 0 && (
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px]">
                <thead className="bg-[var(--paper)]">
                  <tr>
                    {["Student", "Contact", "Interested in"].map((col) => (
                      <th key={col} scope="col" className="px-5 py-3.5 text-left text-xs font-semibold text-[var(--ink-soft)]">
                        {col}
                      </th>
                    ))}
                    <th scope="col" className="px-5 py-3.5 text-right text-xs font-semibold text-[var(--ink-soft)]">
                      Decision
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {filtered.map((reg) => (
                    <tr key={reg._id} className="transition-colors hover:bg-[var(--paper)]/60">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(reg.fullName)}</span>
                          <div>
                            <p className="text-sm font-semibold">{reg.fullName || "Unnamed student"}</p>
                            <p className="mt-0.5 text-xs text-[var(--ink-soft)]">Applied {formatDate(reg.createdAt)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium">{reg.email || "-"}</p>
                        <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{reg.phone || "-"}</p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          {reg.interestedCountry && <span className="rounded-full bg-[var(--teal-tint)] px-3 py-1 text-xs font-semibold text-[var(--teal)]">{reg.interestedCountry}</span>}
                          <span className="max-w-[220px] truncate text-sm text-[var(--ink-soft)]" title={reg.interestedProgram}>{reg.interestedProgram || "-"}</span>
                          {reg.loanStatus && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Loan: {reg.loanStatus}</span>}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <ActionButtons reg={reg} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Mobile cards */}
          {filtered.length > 0 && (
            <ul className="divide-y divide-[var(--line)] md:hidden">
              {filtered.map((reg) => (
                <li key={reg._id} className="p-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(reg.fullName)}</span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{reg.fullName || "Unnamed student"}</p>
                      <p className="text-xs text-[var(--ink-soft)]">Applied {formatDate(reg.createdAt)}</p>
                    </div>
                  </div>
                  <dl className="mt-3 space-y-1 text-xs">
                    <div className="flex justify-between gap-4"><dt className="text-[var(--ink-soft)]">Email</dt><dd className="truncate font-semibold">{reg.email || "-"}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-[var(--ink-soft)]">Phone</dt><dd className="font-semibold">{reg.phone || "-"}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-[var(--ink-soft)]">Country</dt><dd className="font-semibold">{reg.interestedCountry || "-"}</dd></div>
                    <div className="flex justify-between gap-4"><dt className="text-[var(--ink-soft)]">Program</dt><dd className="truncate font-semibold">{reg.interestedProgram || "-"}</dd></div>
                    {reg.loanStatus && <div className="flex justify-between gap-4"><dt className="text-[var(--ink-soft)]">Loan</dt><dd className="font-semibold">{reg.loanStatus}</dd></div>}
                  </dl>
                  <div className="mt-4"><ActionButtons reg={reg} compact /></div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Confirmation dialog (replaces window.confirm / window.prompt) */}
      <AnimatePresence>
        {pending && (
          <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--ink)]/55 p-0 backdrop-blur-sm sm:items-center sm:p-5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !actionLoading) closeDialog();
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="registration-dialog-title"
              initial={reduceMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="w-full max-w-md rounded-t-[28px] bg-white p-6 shadow-2xl sm:rounded-[28px] sm:p-8"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 id="registration-dialog-title" className="gx-display text-2xl font-medium">
                    {pending.type === "approve" ? "Approve this student?" : "Reject this registration?"}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                    {pending.type === "approve" ? (
                      <>This creates an account for <span className="font-semibold text-[var(--ink)]">{pending.reg.fullName}</span> and generates their login credentials.</>
                    ) : (
                      <>You're rejecting the registration from <span className="font-semibold text-[var(--ink)]">{pending.reg.fullName}</span>.</>
                    )}
                  </p>
                </div>
                <button type="button" onClick={closeDialog} disabled={!!actionLoading} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                  <X className="h-5 w-5" />
                </button>
              </div>

              {pending.type === "reject" && (
                <label className="mt-5 block text-sm font-semibold">
                  Reason <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    rows={3}
                    autoFocus
                    placeholder="Add a short note for your records"
                    className="mt-2 block w-full resize-none rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-[15px] font-normal outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
                  />
                </label>
              )}

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" onClick={closeDialog} disabled={!!actionLoading} className="min-h-11 rounded-xl px-5 text-sm font-semibold text-[var(--ink-soft)] transition hover:bg-[var(--paper)]">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmAction}
                  disabled={!!actionLoading}
                  className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition disabled:cursor-wait disabled:opacity-70 ${
                    pending.type === "approve" ? "bg-[var(--teal)] hover:bg-[#0B5C56]" : "bg-rose-600 hover:bg-rose-700"
                  }`}
                >
                  {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : pending.type === "approve" ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  {pending.type === "approve" ? "Approve student" : "Reject registration"}
                </button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}