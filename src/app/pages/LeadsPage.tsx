import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { AlertCircle, Download, Filter, Loader2, Plus, RefreshCw, Search, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { AddLeadModal } from "../components/modals/AddLeadModal";
import { AgentAddLeadModal } from "../components/modals/AgentAddLeadModal";
import { PromoteLeadModal } from "../components/modals/PromoteLeadModal";
import { BulkUploadLeadsModal } from "../components/modals/BulkUploadLeadsModal";
import { EditLeadModal } from "../components/modals/EditLeadModal";
import { leadApi, adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

// The modals receive this exact shape, so the field names and "-" placeholders are unchanged.
type LeadRow = {
  id: string | number;
  gxId: string;
  name: string;
  leadType: string;
  email?: string;
  phone: string;
  country: string;
  interest: string;
  source: string;
  status: string;
  assignedTo: string;
  sourceAgent: string;
  statusColor: string;
  followUpDate: string;
  notes: string;
  course: string;
  intake: string;
};

const PAGE_SIZE = 10;

// Every status shows its text, so color is never the only signal.
const STATUS_STYLE: Record<string, string> = {
  New: "bg-[var(--teal-tint)] text-[var(--teal)]",
  Pending: "bg-[#FDF3DC] text-[#8A5A00]",
  Interested: "bg-[#E8EEF9] text-[#1F3A8A]",
  "Not Interested": "bg-[var(--paper)] text-[var(--ink-soft)]",
  Converted: "bg-[var(--teal)] text-white",
  Rejected: "bg-rose-50 text-rose-700",
};

const show = (v?: string | number) => (v === undefined || v === null || v === "" || v === "-" ? "—" : String(v));

const formatDate = (d: string) =>
  !d || d === "-"
    ? "—"
    : new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const initials = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

// Neutralise spreadsheet formulas in exported text
const csvCell = (value: string) => {
  const s = /^[=@\t\r]/.test(value) ? `'${value}` : value;
  return `"${s.replace(/"/g, '""')}"`;
};

export function LeadsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadRow | null>(null);
  const [promotingLead, setPromotingLead] = useState<LeadRow | null>(null);
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const latestRequest = useRef(0);

  const location = useLocation();
  const isAssignedView = location.pathname.includes("assigned-leads");

  // UI-only gating. The API must also enforce these permissions on the server.
  const [role] = useState(() => {
    try {
      return localStorage.getItem("userRole");
    } catch {
      return null;
    }
  });
  const isAdmin = role === "ADMIN";
  const canPromote = isAdmin || role === "TELECALLER";
  const canEdit = isAdmin || role === "TELECALLER";

  // quiet = refresh in the background without swapping the list for skeletons
  const fetchLeads = useCallback(
    async (quiet = false) => {
      const requestId = ++latestRequest.current;
      if (!quiet) setLoading(true);
      setLoadError("");
      try {
        let res: any;
        if (isAssignedView) {
          res = await leadApi.getMyLeads();
        } else if (role === "TELECALLER") {
          res = await leadApi.getLeads();
        } else if (isAdmin || role === "COUNSELLOR") {
          res = await adminApi.leads.list({});
        } else {
          res = await leadApi.getMyLeads();
        }
        if (requestId !== latestRequest.current) return; // a newer request replaced this one

        const rawLeads = res.data?.leads || res.leads || res.data || [];
        const mapped: LeadRow[] = rawLeads.map((apiLead: any, index: number) => ({
          id: apiLead._id || apiLead.id || index + 1000,
          gxId: apiLead.gxId || "-",
          name: apiLead.name || "Unknown",
          leadType: apiLead.leadType || "-",
          email: apiLead.email || undefined,
          phone: apiLead.phone || "-",
          country: apiLead.interestCountry || apiLead.country || "-",
          interest: apiLead.interestedLevel || apiLead.interest || "-",
          source: apiLead.source || "-",
          status: apiLead.status || "New",
          assignedTo: apiLead.assignedTo?.name || apiLead.assignedAgent?.name || apiLead.agent || "-",
          sourceAgent: apiLead.sourceAgent?.name || apiLead.sourceAgent || "-",
          statusColor: "bg-blue-100 text-blue-700",
          followUpDate: apiLead.followUpDate ? new Date(apiLead.followUpDate).toISOString().split("T")[0] : "-",
          notes: apiLead.notes || "",
          course: apiLead.course || "",
          intake: apiLead.intake || "",
        }));
        setLeads(mapped);
      } catch (err) {
        console.error("Failed to load leads from API", err);
        if (requestId !== latestRequest.current) return;
        setLoadError("We couldn't load your leads. Please try again.");
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [role, isAdmin, isAssignedView],
  );

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) dialog.showModal();
    if (!pendingDelete && dialog.open) dialog.close();
  }, [pendingDelete]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await leadApi.deleteLead(pendingDelete.id);
      toast.success("Lead deleted");
      setPendingDelete(null);
      fetchLeads(true);
    } catch (err) {
      console.error("Failed to delete lead:", err);
      setDeleteError("We couldn't delete this lead. Please try again.");
    } finally {
      setDeleting(false);
    }
  };

  const filteredLeads = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesSearch =
        !q ||
        [lead.name, lead.phone, lead.country, lead.course, lead.assignedTo].some((v) => v?.toLowerCase().includes(q));
      const matchesStatus = statusFilter === "All" || lead.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [leads, searchTerm, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageLeads = filteredLeads.slice(pageStart, pageStart + PAGE_SIZE);
  const hasFilters = searchTerm.trim() !== "" || statusFilter !== "All";

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
    setPage(1);
  };

  const exportCsv = () => {
    const headers = ["Name", "Phone", "Email", "Country", "Interest", "Course", "Lead source", "Source agent", "Assigned to", "Status", "Follow-up date"];
    const rows = filteredLeads.map((l) => [
      l.name, l.phone, l.email ?? "", l.country, l.interest, l.course, l.source, l.sourceAgent, l.assignedTo, l.status, l.followUpDate,
    ]);
    const csv = [headers, ...rows].map((r) => r.map((c) => csvCell(String(c ?? ""))).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${isAssignedView ? "assigned-leads" : "leads"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  const rowButton = "inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition";

  const renderActions = (lead: LeadRow) => (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to={`/leads/${lead.id}`}
        aria-label={`View ${lead.name}`}
        className={`${rowButton} border border-[var(--line)] hover:border-[var(--ink)]/40`}
      >
        View
      </Link>
      {canEdit && (
        <button type="button" onClick={() => setEditingLead(lead)} aria-label={`Edit ${lead.name}`} className={`${rowButton} text-[var(--teal)] hover:bg-[var(--teal-tint)]`}>
          Edit
        </button>
      )}
      {canPromote && (
        <button type="button" onClick={() => setPromotingLead(lead)} aria-label={`Promote ${lead.name}`} className={`${rowButton} text-[var(--teal)] hover:bg-[var(--teal-tint)]`}>
          Promote
        </button>
      )}
      {isAdmin && (
        <button
          type="button"
          onClick={() => {
            setDeleteError("");
            setPendingDelete({ id: String(lead.id), name: lead.name });
          }}
          aria-label={`Delete ${lead.name}`}
          className="grid h-11 w-11 place-items-center rounded-full text-rose-600 transition hover:bg-rose-50"
        >
          <Trash2 className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  );

  const StatusPill = ({ status }: { status: string }) => (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[status] || "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>{status}</span>
  );

  const th = "px-5 py-4";

  return (
    <div className="gx-root space-y-8 text-[var(--ink)]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
        .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
        .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
      `}</style>

      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--teal)]">Leads</p>
          <h1 className="gx-display mt-2 text-3xl font-medium sm:text-4xl">{isAssignedView ? "Assigned leads" : "Leads management"}</h1>
          <p className="mt-2 max-w-xl leading-7 text-[var(--ink-soft)]">
            {isAssignedView ? "Manage the leads assigned specifically to you." : "Manage and track all your leads in one place."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredLeads.length === 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ink)]/20 bg-white px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" /> Export
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowBulkModal(true)}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--teal)] bg-white px-5 text-sm font-semibold text-[var(--teal)] transition hover:bg-[var(--teal-tint)]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" /> Bulk upload
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add lead
          </button>
        </div>
      </header>

      <section aria-labelledby="leads-title" className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
        <div className="flex flex-col gap-4 border-b border-[var(--line)] p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 id="leads-title" className="gx-display text-2xl font-medium">All leads</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]" aria-live="polite">
              {loading || loadError ? "Loading leads…" : `${filteredLeads.length} ${filteredLeads.length === 1 ? "lead" : "leads"}${hasFilters ? " match your filters" : ""}`}
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <SmoothInput
                type="search"
                aria-label="Search leads by name, phone, country, course or assignee"
                placeholder="Search leads"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-4 text-sm text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </div>
            <div className="relative">
              <Filter className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="block min-h-11 w-full rounded-xl border border-[var(--line)] bg-white py-2 pl-10 pr-8 text-sm font-semibold outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              >
                <option value="All">All statuses</option>
                <option value="New">New</option>
                <option value="Pending">Pending</option>
                <option value="Interested">Interested</option>
                <option value="Not Interested">Not Interested</option>
                <option value="Converted">Converted</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>
        </div>

        {loadError ? (
          <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <p className="gx-display text-xl font-medium">Leads didn’t load</p>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{loadError}</p>
            </div>
            <button
              type="button"
              onClick={() => fetchLeads()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-5 sm:p-6" aria-busy="true" role="status" aria-label="Loading leads">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-2xl bg-[var(--paper)] motion-safe:animate-pulse" />
            ))}
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--paper)] text-[var(--teal)]">
              <Users className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="gx-display mt-4 text-lg font-medium">{hasFilters ? "No leads match your filters" : "No leads yet"}</p>
            <p className="mt-1 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
              {hasFilters ? "Try a different search, or clear your filters to see every lead." : isAssignedView ? "Leads assigned to you will show up here." : "Add your first lead to start building your pipeline."}
            </p>
            {hasFilters ? (
              <button type="button" onClick={clearFilters} className="mt-5 inline-flex min-h-11 items-center rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50">
                Clear filters
              </button>
            ) : (
              !isAssignedView && (
                <button type="button" onClick={() => setShowAddModal(true)} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add lead
                </button>
              )
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1000px] text-left">
                <caption className="sr-only">Leads with contact details, interest, source, assignee, status, follow-up date and actions</caption>
                <thead className="bg-[var(--paper)] text-xs font-semibold uppercase tracking-wider text-[var(--ink-soft)]">
                  <tr>
                    <th scope="col" className={th}>Lead</th>
                    <th scope="col" className={th}>Country</th>
                    <th scope="col" className={th}>Interest &amp; course</th>
                    <th scope="col" className={th}>Source</th>
                    <th scope="col" className={th}>Assigned to</th>
                    <th scope="col" className={th}>Status</th>
                    <th scope="col" className={th}>Follow-up</th>
                    <th scope="col" className={`${th} text-right`}>Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--line)]">
                  {pageLeads.map((lead) => (
                    <tr key={String(lead.id)} className="transition-colors hover:bg-[var(--paper)]/60">
                      <th scope="row" className="px-5 py-4 font-normal">
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold text-[var(--teal)]" aria-hidden="true">{initials(lead.name)}</span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{lead.name}</p>
                            <p className="text-xs tabular-nums text-[var(--ink-soft)]">{show(lead.phone)}</p>
                          </div>
                        </div>
                      </th>
                      <td className="px-5 py-4 text-sm">{show(lead.country)}</td>
                      <td className="px-5 py-4 text-sm">
                        <p>{show(lead.interest)}</p>
                        <p className="text-xs text-[var(--ink-soft)]">{show(lead.course)}</p>
                      </td>
                      <td className="px-5 py-4 text-sm">
                        <p>{show(lead.source)}</p>
                        {lead.sourceAgent !== "-" && <p className="text-xs text-[var(--ink-soft)]">via {lead.sourceAgent}</p>}
                      </td>
                      <td className={`px-5 py-4 text-sm font-semibold ${lead.assignedTo === "-" ? "text-[var(--ink-soft)]" : "text-[var(--teal)]"}`}>{show(lead.assignedTo)}</td>
                      <td className="px-5 py-4"><StatusPill status={lead.status} /></td>
                      <td className="px-5 py-4 text-sm tabular-nums">{formatDate(lead.followUpDate)}</td>
                      <td className="px-5 py-4"><div className="flex justify-end">{renderActions(lead)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="space-y-3 p-4 sm:p-5 lg:hidden">
              {pageLeads.map((lead) => (
                <li key={String(lead.id)} className="rounded-2xl border border-[var(--line)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-sm font-bold text-[var(--teal)]" aria-hidden="true">{initials(lead.name)}</span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{lead.name}</p>
                        <p className="text-xs tabular-nums text-[var(--ink-soft)]">{show(lead.phone)}</p>
                      </div>
                    </div>
                    <StatusPill status={lead.status} />
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                    <div><dt className="text-xs text-[var(--ink-soft)]">Country</dt><dd className="font-semibold">{show(lead.country)}</dd></div>
                    <div><dt className="text-xs text-[var(--ink-soft)]">Interest</dt><dd className="font-semibold">{show(lead.interest)}</dd></div>
                    <div><dt className="text-xs text-[var(--ink-soft)]">Course</dt><dd className="font-semibold">{show(lead.course)}</dd></div>
                    <div><dt className="text-xs text-[var(--ink-soft)]">Source</dt><dd className="font-semibold">{show(lead.source)}</dd></div>
                    <div><dt className="text-xs text-[var(--ink-soft)]">Assigned to</dt><dd className="font-semibold text-[var(--teal)]">{show(lead.assignedTo)}</dd></div>
                    <div><dt className="text-xs text-[var(--ink-soft)]">Follow-up</dt><dd className="font-semibold tabular-nums">{formatDate(lead.followUpDate)}</dd></div>
                  </dl>
                  <div className="mt-4 border-t border-[var(--line)] pt-3">{renderActions(lead)}</div>
                </li>
              ))}
            </ul>

            <nav aria-label="Pagination" className="flex flex-col gap-3 border-t border-[var(--line)] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-[var(--ink-soft)]" aria-live="polite">
                Showing <span className="font-semibold text-[var(--ink)]">{pageStart + 1}–{pageStart + pageLeads.length}</span> of{" "}
                <span className="font-semibold text-[var(--ink)]">{filteredLeads.length}</span> leads
              </p>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="min-h-11 rounded-full border border-[var(--line)] px-5 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:cursor-not-allowed disabled:opacity-50">
                    Previous
                  </button>
                  <span className="px-2 text-sm tabular-nums text-[var(--ink-soft)]">Page {currentPage} of {totalPages}</span>
                  <button type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)} className="min-h-11 rounded-full border border-[var(--line)] px-5 text-sm font-semibold transition hover:border-[var(--ink)]/40 disabled:cursor-not-allowed disabled:opacity-50">
                    Next
                  </button>
                </div>
              )}
            </nav>
          </>
        )}
      </section>

      {role === "AGENT" || role === "AGENT_MANAGER" ? (
        <AgentAddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={() => fetchLeads(true)} />
      ) : (
        <AddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={() => fetchLeads(true)} />
      )}
      <PromoteLeadModal isOpen={!!promotingLead} lead={promotingLead} onClose={() => setPromotingLead(null)} onSuccess={() => fetchLeads(true)} />
      {showBulkModal && <BulkUploadLeadsModal onClose={() => setShowBulkModal(false)} onSuccess={() => fetchLeads(true)} />}
      <EditLeadModal
        isOpen={!!editingLead}
        lead={editingLead}
        onClose={() => setEditingLead(null)}
        onSuccess={() => {
          setEditingLead(null);
          fetchLeads(true);
        }}
      />

      {/* Delete confirmation */}
      <dialog
        ref={dialogRef}
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        onCancel={(e) => {
          if (deleting) e.preventDefault();
        }}
        onClose={() => {
          if (!deleting) setPendingDelete(null);
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl bg-white p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[#14213D]/55 backdrop:backdrop-blur-sm"
      >
        {pendingDelete && (
          <div className="p-6 sm:p-8">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
              <Trash2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="delete-title" className="gx-display mt-5 text-2xl font-medium">Delete {pendingDelete.name}?</h2>
            <p id="delete-desc" className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">This permanently removes the lead. This action can’t be undone.</p>
            {deleteError && (
              <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{deleteError}</p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" autoFocus disabled={deleting} onClick={() => setPendingDelete(null)} className="min-h-11 rounded-full border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)]/50 disabled:opacity-60">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={confirmDelete} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-70">
                {deleting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {deleting ? "Deleting…" : "Delete lead"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}