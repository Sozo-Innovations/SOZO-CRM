import { SmoothInput } from "@/app/components/ui/smooth-input";
import { useState, useEffect, useMemo, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  PhoneCall,
  Clock,
  UserPlus,
  History,
  Search,
  Phone,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { leadApi } from "../../lib/api";

type Tab = "new" | "missed" | "old";

const queueStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-queue {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-queue .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-queue :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const fieldClass =
  "w-full rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15";

const tabs: { id: Tab; label: string; icon: typeof UserPlus; tint: string }[] = [
  { id: "new", label: "Fresh leads", icon: UserPlus, tint: "bg-[var(--teal)]" },
  { id: "missed", label: "Missed callbacks", icon: History, tint: "bg-rose-600" },
  { id: "old", label: "Total queue", icon: Clock, tint: "bg-[var(--ink)]" },
];

const statusTone: Record<string, string> = {
  New: "bg-[var(--teal-tint)] text-[var(--teal)]",
  Contacted: "bg-sky-50 text-sky-800",
  Interested: "bg-emerald-50 text-emerald-800",
  "Not interested": "bg-slate-100 text-slate-700",
  "Call not answered": "bg-rose-50 text-rose-700",
  "Follow-up scheduled": "bg-amber-50 text-amber-800",
};

function isOverdue(lead: any) {
  return Boolean(lead.followUpDate) && new Date(lead.followUpDate).getTime() < Date.now();
}

export function QueuePage() {
  const reduce = useReducedMotion();
  const [activeTab, setActiveTab] = useState<Tab>("new");
  const [searchTerm, setSearchTerm] = useState("");
  const [queue, setQueue] = useState({
    newLeads: [],
    missedFollowups: [],
    oldLeads: [],
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showLogModal, setShowLogModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<any>(null);

  useEffect(() => {
    fetchQueue();
  }, []);

  const fetchQueue = async () => {
    try {
      setLoading(true);
      setLoadError("");
      const res: any = await leadApi.getLeadQueue();
      const data = res.data || res;
      let newLeads = data.newLeads || [];
      let missedFollowups = data.missedFollowups || [];
      let oldLeads = data.oldLeads || [];

      // If the backend returned a flat array, we filter it locally
      if (Array.isArray(data)) {
        newLeads = data.filter((l: any) => !l.status || l.status === "New");

        missedFollowups = data.filter((l: any) => {
          if (l.status === "Call not answered") return true;
          if (l.status === "Follow-up scheduled" && l.followUpDate) {
            return new Date(l.followUpDate).getTime() < new Date().getTime();
          }
          return false;
        });

        oldLeads = data; // Total queue shows all leads
      }

      setQueue({
        newLeads,
        missedFollowups,
        oldLeads,
      });
    } catch (err) {
      console.error("Failed to fetch queue", err);
      setLoadError("We couldn't load your queue. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const activeList = useMemo(() => {
    const list =
      activeTab === "new" ? queue.newLeads : activeTab === "missed" ? queue.missedFollowups : queue.oldLeads;
    const term = searchTerm.trim().toLowerCase();
    if (!term) return list;
    return list.filter((lead: any) =>
      [lead.name, lead.phone, lead.country, lead.source]
        .filter(Boolean)
        .some((value: string) => String(value).toLowerCase().includes(term)),
    );
  }, [activeTab, queue, searchTerm]);

  const handleOpenLog = (lead: any) => {
    setSelectedLead(lead);
    setShowLogModal(true);
  };

  if (loading) {
    return (
      <div className="gx-queue p-4 sm:p-6">
        <style>{queueStyles}</style>
        <div role="status" aria-live="polite" className="space-y-4">
          <span className="sr-only">Loading your work queue…</span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-24 animate-pulse rounded-2xl bg-[var(--paper)]" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl bg-[var(--paper)]" />
        </div>
      </div>
    );
  }

  return (
    <div className="gx-queue p-4 text-[var(--ink)] antialiased sm:p-6">
      <style>{queueStyles}</style>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gx-display text-3xl font-medium">Telecaller queue</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Work through your incoming leads and follow-ups in order.</p>
        </div>
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search your queue</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
          <SmoothInput
            type="text"
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            placeholder="Search name, phone, country"
            className={`${fieldClass} pl-10`}
          />
        </label>
      </header>

      {loadError && (
        <div role="alert" className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </p>
          <button type="button" onClick={fetchQueue} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">
            Retry
          </button>
        </div>
      )}

      {/* Tabs as summary cards */}
      <div role="tablist" aria-label="Queue categories" className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {tabs.map(({ id, label, icon: Icon, tint }) => {
          const isActive = activeTab === id;
          const count =
            id === "new" ? queue.newLeads.length : id === "missed" ? queue.missedFollowups.length : queue.oldLeads.length;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={isActive}
              aria-controls="queue-panel"
              onClick={() => setActiveTab(id)}
              className={`group relative overflow-hidden rounded-2xl border p-5 text-left transition duration-300 ${
                isActive
                  ? "border-[var(--ink)]/20 bg-white shadow-lg shadow-slate-900/5"
                  : "border-[var(--line)] bg-white hover:-translate-y-0.5 hover:border-[var(--ink)]/20"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="queue-tab-indicator"
                  className={`absolute inset-x-0 top-0 h-1 ${tint}`}
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    isActive ? `${tint} text-white` : "bg-[var(--paper)] text-[var(--ink-soft)]"
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold">{label}</span>
              </div>
              <p className="gx-display mt-4 text-3xl font-medium tabular-nums">{count}</p>
            </button>
          );
        })}
      </div>

      {/* Queue table */}
      <section id="queue-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[var(--paper)] text-xs font-semibold text-[var(--ink-soft)]">
              <tr>
                <th scope="col" className="px-6 py-4">Lead</th>
                <th scope="col" className="px-6 py-4">Source and country</th>
                <th scope="col" className="px-6 py-4">Last status</th>
                <th scope="col" className="px-6 py-4">Scheduled</th>
                <th scope="col" className="px-6 py-4">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <AnimatePresence mode="wait" initial={false}>
              <motion.tbody
                key={activeTab}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="divide-y divide-[var(--line)]"
              >
                {activeList.length > 0 ? (
                  activeList.map((lead: any) => {
                    const overdue = isOverdue(lead);
                    return (
                      <tr key={lead._id} className="group transition-colors hover:bg-[var(--paper)]/60">
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--teal-tint)] font-semibold text-[var(--teal)]">
                              {lead.name ? lead.name[0].toUpperCase() : "L"}
                            </span>
                            <div>
                              <p className="text-sm font-semibold">{lead.name}</p>
                              <p className="text-xs text-[var(--ink-soft)] tabular-nums">{lead.phone}</p>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <p className="text-sm font-medium">{lead.source}</p>
                          <p className="text-xs text-[var(--ink-soft)]">{lead.country || "Country not set"}</p>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone[lead.status || "New"] || "bg-slate-100 text-slate-700"}`}>
                            {lead.status || "New"}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center gap-1.5 text-sm">
                            <Clock className={`h-3.5 w-3.5 ${overdue ? "text-rose-600" : "text-[var(--ink-soft)]"}`} aria-hidden="true" />
                            {lead.followUpDate ? (
                              <span className={overdue ? "font-semibold text-rose-700" : "text-[var(--ink-soft)]"}>
                                {new Date(lead.followUpDate).toLocaleDateString()}
                                {overdue && <span className="ml-1.5 text-xs">· overdue</span>}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-soft)]">Immediate</span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="flex items-center justify-end gap-2">
                            {lead.phone ? (
                              <a
                                href={`tel:${lead.phone}`}
                                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--teal)] px-4 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
                              >
                                <Phone className="h-4 w-4" aria-hidden="true" />
                                Call now
                              </a>
                            ) : (
                              <span className="inline-flex min-h-11 items-center px-3 text-sm text-[var(--ink-soft)]">No number</span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenLog(lead)}
                              aria-label={`Log call for ${lead.name || "lead"}`}
                              className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] text-[var(--ink-soft)] transition hover:border-[var(--ink)]/30 hover:text-[var(--ink)]"
                            >
                              <History className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-6 py-16 text-center">
                      <div className="flex flex-col items-center">
                        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--teal-tint)] text-[var(--teal)]">
                          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                        </span>
                        <p className="font-semibold">
                          {searchTerm ? "No leads match your search" : "Queue is clear for this category"}
                        </p>
                        <p className="mt-1 text-sm text-[var(--ink-soft)]">
                          {searchTerm ? "Try a different name, phone number, or country." : "Nothing needs your attention here right now."}
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </motion.tbody>
            </AnimatePresence>
          </table>
        </div>
      </section>

      <AnimatePresence>
        {showLogModal && selectedLead && (
          <CallLogModal
            lead={selectedLead}
            onClose={() => setShowLogModal(false)}
            onSuccess={() => {
              setShowLogModal(false);
              fetchQueue();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CallLogModal({ lead, onClose, onSuccess }: { lead: any; onClose: () => void; onSuccess: () => void }) {
  const reduce = useReducedMotion();
  const [loading, setLoading] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [formData, setFormData] = useState({
    name: lead.name || "",
    email: lead.email || "",
    phone: lead.phone || "",
    status: lead.status || "Contacted",
    notes: "",
    followUpDate: "",
    country: lead.country || "",
    course: lead.course || "",
    intake: lead.intake || "",
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [loading, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError("");
    try {
      setLoading(true);
      await leadApi.updateLeadStatus(lead._id, formData);
      onSuccess();
    } catch (err) {
      console.error(err);
      setSaveError("We couldn't save this call log. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const set = (key: keyof typeof formData) => (e: any) => setFormData({ ...formData, [key]: e.target.value });

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[var(--ink)]/50 p-4 backdrop-blur-sm"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={() => !loading && onClose()}
    >
      <motion.section
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-log-title"
        initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 8, scale: 0.98 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        className="my-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
      >
        <header className="flex items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--paper)] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ink)] text-white">
              <PhoneCall className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="call-log-title" className="gx-display text-xl font-medium">Log call</h2>
              <p className="text-sm text-[var(--ink-soft)]">{lead.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close call log"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-soft)] transition hover:bg-[var(--line)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-6 overflow-y-auto p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Name
              <SmoothInput type="text" value={formData.name} onChange={set("name")} className={`mt-2 ${fieldClass}`} />
            </label>
            <label className="block text-sm font-semibold">
              Email
              <SmoothInput type="email" value={formData.email} onChange={set("email")} className={`mt-2 ${fieldClass}`} />
            </label>
            <label className="block text-sm font-semibold">
              Phone
              <SmoothInput type="text" value={formData.phone} onChange={set("phone")} className={`mt-2 ${fieldClass}`} />
            </label>
            <label className="block text-sm font-semibold">
              Outcome
              <select value={formData.status} onChange={set("status")} className={`mt-2 ${fieldClass}`}>
                <option>Contacted</option>
                <option>Call not answered</option>
                <option>Interested</option>
                <option>Not interested</option>
                <option>Follow-up scheduled</option>
              </select>
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Next follow-up
              <SmoothInput type="date" value={formData.followUpDate} onChange={set("followUpDate")} className={`mt-2 ${fieldClass}`} />
            </label>
          </div>

          <label className="block text-sm font-semibold">
            Call notes
            <textarea
              value={formData.notes}
              onChange={set("notes")}
              rows={4}
              placeholder="A short summary of the conversation"
              className={`mt-2 resize-y ${fieldClass}`}
            />
          </label>

          <fieldset className="space-y-4 rounded-2xl bg-[var(--paper)] p-5">
            <legend className="flex items-center gap-2 px-1 text-sm font-semibold">
              <UserPlus className="h-4 w-4 text-[var(--teal)]" aria-hidden="true" />
              Lead details
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                Country
                <SmoothInput type="text" placeholder="e.g. Canada" value={formData.country} onChange={set("country")} className={`mt-1.5 ${fieldClass}`} />
              </label>
              <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                Course
                <SmoothInput type="text" placeholder="e.g. MBA" value={formData.course} onChange={set("course")} className={`mt-1.5 ${fieldClass}`} />
              </label>
              <label className="block text-xs font-semibold text-[var(--ink-soft)]">
                Intake
                <SmoothInput type="text" placeholder="e.g. 2026" value={formData.intake} onChange={set("intake")} className={`mt-1.5 ${fieldClass}`} />
              </label>
            </div>
          </fieldset>

          {saveError && (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {saveError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--teal)] font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-70"
          >
            {loading ? "Saving…" : "Save call log"}
            {!loading && <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>
      </motion.section>
    </motion.div>
  );
}