import { useMemo, type CSSProperties } from "react";
import { Link } from "react-router";
import { ArrowRight, UserRoundSearch } from "lucide-react";

type Lead = {
  id?: string | number;
  name: string;
  country?: string;
  course?: string;
  source?: string;
  agent?: string;
  status?: string;
};

type Props = {
  leads?: Lead[];
  onSelect?: (lead: Lead) => void;
};

/* Same tokens as the landing page and the other dashboard components. */
const C = {
  ink: "#14213D",
  inkSoft: "#4B5566",
  paper: "#F7F4EE",
  line: "#E4DED3",
  teal: "#0F766E",
  tealTint: "#E3F1EE",
};

const rootStyle = {
  fontFamily: "'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif",
} as CSSProperties;
const displayStyle = {
  fontFamily: "'Fraunces', Georgia, serif",
  letterSpacing: "-0.02em",
} as CSSProperties;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#0F766E]/25";

/* Status badges: always show the status text, so color is never the only signal. */
const badgeFor = (status = ""): CSSProperties => {
  const s = status.toLowerCase();
  if (/(lost|reject|drop|declin|invalid)/.test(s)) return { background: "#FFF1F3", color: "#BE123C" };
  if (/(convert|won|enrol|admitted|closed)/.test(s)) return { background: C.teal, color: "#FFFFFF" };
  if (/(qualif|appl|progress|offer|document|visa)/.test(s)) return { background: C.tealTint, color: C.teal };
  if (/(contact|follow|call|pending|wait)/.test(s)) return { background: "#FFF4DB", color: "#8A5A00" };
  if (/(new)/.test(s)) return { background: "#E8ECF4", color: C.ink };
  return { background: C.paper, color: C.inkSoft };
};

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

function Avatar({ name, size }: { name: string; size: "sm" | "md" }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${
        size === "md" ? "h-11 w-11 text-sm" : "h-9 w-9 text-xs"
      }`}
      style={{ background: C.ink }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

function StatusBadge({ status }: { status?: string }) {
  if (!status) return <span style={{ color: C.inkSoft }}>Not set</span>;
  return (
    <span
      className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold"
      style={badgeFor(status)}
    >
      {status}
    </span>
  );
}

function NameCell({ lead, onSelect }: { lead: Lead; onSelect?: (lead: Lead) => void }) {
  return onSelect ? (
    <button
      type="button"
      onClick={() => onSelect(lead)}
      className={`min-h-11 rounded-lg text-left text-[15px] font-semibold underline-offset-4 hover:underline ${focusRing}`}
    >
      {lead.name}
    </button>
  ) : (
    <span className="text-[15px] font-semibold">{lead.name}</span>
  );
}

export function RecentLeadsTable({ leads = [], onSelect }: Props) {
  const rows = useMemo(() => (Array.isArray(leads) ? leads : []), [leads]);

  return (
    <section
      className="overflow-hidden rounded-[28px] border bg-white shadow-[0_30px_80px_-45px_rgba(20,33,61,0.35)]"
      style={{ ...rootStyle, borderColor: C.line, color: C.ink }}
      aria-labelledby="recent-leads-title"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b p-5 sm:p-6" style={{ borderColor: C.line }}>
        <div>
          <h2 id="recent-leads-title" className="text-2xl font-medium" style={displayStyle}>
            Recent leads
          </h2>
          <p className="mt-1 text-sm leading-6" style={{ color: C.inkSoft }}>
            The latest enquiries, with their owner and status.
          </p>
        </div>
        <Link
          to="/leads"
          className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors duration-200 hover:bg-[#F7F4EE] ${focusRing}`}
          style={{ borderColor: C.line }}
        >
          View all leads <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ background: C.tealTint, color: C.teal }}>
            <UserRoundSearch className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="text-base font-semibold">No leads yet</p>
          <p className="max-w-xs text-sm leading-6" style={{ color: C.inkSoft }}>
            New enquiries will show up here as soon as they come in.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Most recent leads</caption>
              <thead style={{ background: C.paper, color: C.inkSoft }}>
                <tr>
                  {["Name", "Country", "Course", "Source", "Agent", "Status"].map((heading) => (
                    <th key={heading} scope="col" className="whitespace-nowrap px-6 py-3.5 font-semibold">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((lead, index) => (
                  <tr
                    key={lead.id ?? index}
                    className="border-t transition-colors duration-150 hover:bg-[#F7F4EE]/70"
                    style={{ borderColor: C.line }}
                  >
                    <th scope="row" className="whitespace-nowrap px-6 py-3 font-normal">
                      <div className="flex items-center gap-3">
                        <Avatar name={lead.name} size="sm" />
                        <NameCell lead={lead} onSelect={onSelect} />
                      </div>
                    </th>
                    <td className="whitespace-nowrap px-6 py-3" style={{ color: C.inkSoft }}>{lead.country || "-"}</td>
                    <td className="whitespace-nowrap px-6 py-3" style={{ color: C.inkSoft }}>{lead.course || "-"}</td>
                    <td className="whitespace-nowrap px-6 py-3" style={{ color: C.inkSoft }}>{lead.source || "-"}</td>
                    <td className="whitespace-nowrap px-6 py-3" style={{ color: C.inkSoft }}>{lead.agent || "-"}</td>
                    <td className="whitespace-nowrap px-6 py-3"><StatusBadge status={lead.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2 p-3 md:hidden">
            {rows.map((lead, index) => (
              <li
                key={lead.id ?? index}
                className="rounded-2xl border p-4"
                style={{ borderColor: C.line }}
              >
                <div className="flex items-start gap-3">
                  <Avatar name={lead.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <NameCell lead={lead} onSelect={onSelect} />
                    <p className="truncate text-sm" style={{ color: C.inkSoft }}>
                      {[lead.country, lead.course].filter(Boolean).join(", ") || "No details yet"}
                    </p>
                  </div>
                  <StatusBadge status={lead.status} />
                </div>
                <dl
                  className="mt-3 grid grid-cols-2 gap-3 rounded-xl px-3.5 py-3 text-sm"
                  style={{ background: C.paper }}
                >
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold" style={{ color: C.inkSoft }}>Source</dt>
                    <dd className="mt-0.5 truncate font-semibold">{lead.source || "-"}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-semibold" style={{ color: C.inkSoft }}>Agent</dt>
                    <dd className="mt-0.5 truncate font-semibold">{lead.agent || "-"}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}