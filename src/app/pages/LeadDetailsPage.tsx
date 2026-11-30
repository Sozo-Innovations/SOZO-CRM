import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useParams, Link } from "react-router";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Clock,
  GraduationCap,
  MapPin,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  Target,
  User,
  UserCheck,
} from "lucide-react";
import { leadApi } from "../../lib/api";

type Lead = {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  status?: string;
  interestCountry?: string;
  interestedLevel?: string;
  course?: string;
  source?: string;
  agent?: string;
  followUpDate?: string;
  notes?: string;
  sourceAgent?: { name?: string };
  assignedTo?: { name?: string };
  assignedAgent?: { name?: string };
};

// Every status shows its text, so color is never the only signal.
const STATUS_STYLE: Record<string, string> = {
  New: "bg-[var(--teal-tint)] text-[var(--teal)]",
  Contacted: "bg-[#FDF3DC] text-[#8A5A00]",
  Qualified: "bg-[var(--teal)] text-white",
  Lost: "bg-rose-50 text-rose-700",
};

const initials = (name?: string) =>
  (name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "?";

function DetailRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--line)] bg-white text-[var(--teal)]">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold text-[var(--ink-soft)]">{label}</dt>
        <dd className="mt-0.5 break-words text-sm font-semibold">{children}</dd>
      </div>
    </div>
  );
}

export function LeadDetailsPage() {
  const { id } = useParams();
  const [lead, setLead] = useState<Lead | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const latestRequest = useRef(0);

  const fetchLeadDetails = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    const requestId = ++latestRequest.current;
    setLoading(true);
    setLoadError("");
    try {
      const res: any = await leadApi.getLeadById(id);
      if (requestId !== latestRequest.current) return; // ignore a stale response
      setLead(res.data || res || null);
    } catch (err) {
      console.error("Failed to load lead details", err);
      if (requestId !== latestRequest.current) return;
      setLoadError("We couldn't load this lead. Please try again.");
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLeadDetails();
  }, [fetchLeadDetails]);

  const styleBlock = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
      .gx-root { --ink:#14213D; --ink-soft:#4B5566; --paper:#F7F4EE; --line:#E4DED3; --teal:#0F766E; --teal-tint:#E3F1EE; --amber:#F2B544; font-family:'Instrument Sans',system-ui,-apple-system,'Segoe UI',sans-serif; }
      .gx-display { font-family:'Fraunces',Georgia,serif; letter-spacing:-0.025em; }
      .gx-root :focus-visible { outline:3px solid var(--teal); outline-offset:3px; border-radius:8px; }
    `}</style>
  );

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
      <div className="gx-root mx-auto max-w-5xl space-y-6" aria-busy="true" role="status" aria-label="Loading lead details">
        {styleBlock}
        {backLink}
        <div className="h-72 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-64 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
          <div className="h-64 rounded-3xl bg-[var(--paper)] motion-safe:animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError || !lead) {
    return (
      <div className="gx-root mx-auto max-w-5xl space-y-6 text-[var(--ink)]">
        {styleBlock}
        {backLink}
        <div role={loadError ? "alert" : undefined} className="flex flex-col items-center gap-4 rounded-3xl border border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h1 className="gx-display text-2xl font-medium">{loadError ? "Lead didn’t load" : "Lead not found"}</h1>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              {loadError || "This lead may have been removed, or the link is incorrect."}
            </p>
          </div>
          {loadError && (
            <button
              type="button"
              onClick={fetchLeadDetails}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
            </button>
          )}
        </div>
      </div>
    );
  }

  const status = lead.status || "New";
  const statusStyle = STATUS_STYLE[status] || "bg-[var(--paper)] text-[var(--ink-soft)]";
  const assignedTo = lead.assignedTo?.name || lead.assignedAgent?.name || lead.agent || "Unassigned";
  const source = lead.sourceAgent?.name || lead.source || "Direct";

  return (
    <div className="gx-root mx-auto max-w-5xl space-y-6 text-[var(--ink)]">
      {styleBlock}
      {backLink}

      {/* Profile banner */}
      <section aria-labelledby="lead-name" className="overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
        <div className="relative h-28 overflow-hidden bg-[var(--ink)] sm:h-32">
          <div className="pointer-events-none absolute -right-16 -top-24 h-56 w-56 rounded-full bg-[var(--teal)]/40 blur-3xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full bg-[var(--amber)]/15 blur-3xl" aria-hidden="true" />
        </div>
        <div className="px-6 pb-8 sm:px-8">
          <div className="-mt-12 flex items-end justify-between gap-4">
            <span className="grid h-24 w-24 place-items-center rounded-3xl bg-white p-1.5 shadow-lg" aria-hidden="true">
              <span className="gx-display grid h-full w-full place-items-center rounded-[20px] bg-[var(--teal-tint)] text-3xl font-medium text-[var(--teal)]">
                {initials(lead.name)}
              </span>
            </span>
            <span className={`mb-1 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${statusStyle}`}>
              <Target className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only">Status: </span>
              {status}
            </span>
          </div>

          <h1 id="lead-name" className="gx-display mt-5 text-3xl font-medium sm:text-4xl">{lead.name || "Unnamed lead"}</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            Lead ID <span className="ml-1 rounded-full bg-[var(--paper)] px-3 py-1 font-mono text-xs font-semibold text-[var(--ink)]">{lead._id || id}</span>
          </p>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Contact */}
        <section aria-labelledby="contact-title" className="rounded-3xl border border-[var(--line)] bg-[var(--paper)] p-6 sm:p-8">
          <h2 id="contact-title" className="gx-display text-2xl font-medium">Contact</h2>
          <dl className="mt-6 space-y-5">
            <DetailRow icon={<Mail className="h-4 w-4" aria-hidden="true" />} label="Email">
              {lead.email ? <a href={`mailto:${lead.email}`} className="hover:underline">{lead.email}</a> : "N/A"}
            </DetailRow>
            <DetailRow icon={<Phone className="h-4 w-4" aria-hidden="true" />} label="Phone">
              {lead.phone ? <a href={`tel:${lead.phone}`} className="tabular-nums hover:underline">{lead.phone}</a> : "N/A"}
            </DetailRow>
            <DetailRow icon={<MapPin className="h-4 w-4" aria-hidden="true" />} label="Country of interest">
              {lead.interestCountry || "N/A"}
            </DetailRow>
          </dl>
        </section>

        {/* Journey */}
        <section aria-labelledby="journey-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
          <h2 id="journey-title" className="gx-display text-2xl font-medium">Lead journey</h2>
          <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <DetailRow icon={<BookOpen className="h-4 w-4" aria-hidden="true" />} label="Interest level">
              {lead.interestedLevel || "N/A"}
            </DetailRow>
            <DetailRow icon={<GraduationCap className="h-4 w-4" aria-hidden="true" />} label="Course">
              {lead.course || "N/A"}
            </DetailRow>
            <DetailRow icon={<User className="h-4 w-4" aria-hidden="true" />} label="Source">
              {source}
            </DetailRow>
            <DetailRow icon={<UserCheck className="h-4 w-4" aria-hidden="true" />} label="Assigned to">
              <span className={assignedTo === "Unassigned" ? "text-[var(--ink-soft)]" : "text-[var(--teal)]"}>{assignedTo}</span>
            </DetailRow>
            <DetailRow icon={<Clock className="h-4 w-4" aria-hidden="true" />} label="Follow-up date">
              {lead.followUpDate
                ? new Date(lead.followUpDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                : "Not scheduled"}
            </DetailRow>
          </dl>
        </section>
      </div>

      {lead.notes && (
        <section aria-labelledby="notes-title" className="rounded-3xl border border-[var(--line)] bg-white p-6 sm:p-8">
          <h2 id="notes-title" className="gx-display flex items-center gap-3 text-2xl font-medium">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            Notes
          </h2>
          <p className="mt-5 whitespace-pre-wrap break-words rounded-2xl bg-[var(--paper)] p-5 text-sm leading-7">{lead.notes}</p>
        </section>
      )}
    </div>
  );
}