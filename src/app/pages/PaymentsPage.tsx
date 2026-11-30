import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, CreditCard, Loader2, Search, Wallet, XCircle, ReceiptText } from "lucide-react";
import { toast } from "sonner";
import { RecordPaymentModal } from "../components/modals/RecordPaymentModal";
import { PaymentRequestModal } from "../components/modals/PaymentRequestModal";
import { adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type Transaction = {
  key: string;
  id: string;
  student: string;
  amount: number;
  status: string;
  date: string;
};

type Summary = {
  totalRevenue: number;
  paid: number;
  pending: number;
  failedCount: number;
};

const money = (value: number) => `₹${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function statusMeta(status: string) {
  const s = status.toLowerCase();
  if (s === "paid" || s === "completed") return { Icon: CheckCircle2, cls: "bg-[var(--teal-tint)] text-[var(--teal)]" };
  if (s === "pending") return { Icon: Clock, cls: "bg-amber-50 text-amber-800" };
  if (s === "failed") return { Icon: XCircle, cls: "bg-rose-50 text-rose-700" };
  return { Icon: Clock, cls: "bg-[var(--paper)] text-[var(--ink-soft)]" };
}

function StatusBadge({ status }: { status: string }) {
  const { Icon, cls } = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cls}`}>
      <Icon className="h-3.5 w-3.5" />
      {status}
    </span>
  );
}

export function PaymentsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);

  useEffect(() => {
    fetchPayments();
  }, []);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const [paymentsRes, summaryRes] = await Promise.all([adminApi.payments.list(), adminApi.payments.getSummary()]);

      const raw = Array.isArray(paymentsRes.data) ? paymentsRes.data : paymentsRes.data?.payments || [];
      setTransactions(
        raw.map((tx: any, index: number) => {
          let status = tx.status || "Pending";
          if (status === "Created") status = "Failed"; // Created payments are shown as failed
          return {
            key: tx._id || tx.gxId || String(index),
            id: tx.gxId || tx._id || "N/A",
            student: tx.studentName || tx.studentId?.name || (typeof tx.studentId === "string" ? tx.studentId : "Student"),
            amount: Number(tx.amount) || 0,
            status,
            date: tx.createdAt ? new Date(tx.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "N/A",
          };
        }),
      );

      const rows: any[] = Array.isArray(summaryRes.data) ? summaryRes.data : [];
      const totalOf = (id: string) => rows.find((r) => r._id === id)?.total || 0;
      const countOf = (id: string) => rows.find((r) => r._id === id)?.count || 0;
      setSummary({
        totalRevenue: totalOf("Paid") + totalOf("Completed"),
        paid: totalOf("Paid"),
        pending: totalOf("Pending"),
        failedCount: countOf("Failed") + countOf("Created"),
      });
    } catch (err: any) {
      console.error("Failed to fetch payments:", err);
      toast.error(err?.message || "We couldn't load payments. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const statusOptions = useMemo(() => ["All", ...Array.from(new Set(transactions.map((t) => t.status)))], [transactions]);

  const term = searchTerm.trim().toLowerCase();
  const visible = transactions.filter(
    (t) => (statusFilter === "All" || t.status === statusFilter) && (!term || t.id.toLowerCase().includes(term) || t.student.toLowerCase().includes(term)),
  );
  const isFiltering = term.length > 0 || statusFilter !== "All";

  // Note: the original "Today's Payments" card showed the all-time Paid total, so it is labelled "Paid" here.
  const statCards = [
    { label: "Total revenue", value: money(summary?.totalRevenue || 0), icon: Wallet },
    { label: "Paid", value: money(summary?.paid || 0), icon: CreditCard },
    { label: "Pending", value: money(summary?.pending || 0), icon: Clock },
    { label: "Failed transactions", value: String(summary?.failedCount || 0), icon: XCircle },
  ];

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
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Payments</h1>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Track revenue, student payments, and what's still outstanding.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setShowRequestModal(true)}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--ink)]/20 bg-white px-6 text-sm font-semibold transition hover:border-[var(--ink)]/50"
            >
              Request payment
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B5C56]"
            >
              Record payment
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {statCards.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-2xl border border-[var(--line)] bg-white p-5">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <Icon className="h-5 w-5" />
              </span>
              {loading && !summary ? (
                <div className="mt-4 h-8 w-24 animate-pulse rounded-full bg-[var(--paper)]" />
              ) : (
                <p className="gx-display mt-4 break-words text-2xl font-medium sm:text-3xl">{value}</p>
              )}
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{label}</p>
            </div>
          ))}
        </div>

        {/* Transactions */}
        <div className="mt-6 overflow-hidden rounded-3xl border border-[var(--line)] bg-white">
          <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <SmoothInput
                type="text"
                placeholder="Search by GX ID or student name"
                aria-label="Search payments"
                value={searchTerm}
                onChange={(e: any) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] bg-white py-3 pl-11 pr-4 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </div>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-11 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
            >
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "All" ? "All statuses" : option}
                </option>
              ))}
            </select>
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block" aria-busy={loading}>
            <table className="w-full min-w-[700px]">
              <thead className="bg-[var(--paper)]">
                <tr>
                  {["Transaction ID", "Student", "Amount", "Status", "Date"].map((col, i) => (
                    <th key={col} scope="col" className={`px-5 py-3.5 text-xs font-semibold text-[var(--ink-soft)] ${i === 2 ? "text-right" : "text-left"}`}>
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {loading &&
                  Array.from({ length: 5 }).map((_, row) => (
                    <tr key={`sk-${row}`}>
                      {Array.from({ length: 5 }).map((_, cell) => (
                        <td key={cell} className="px-5 py-4">
                          <div className="h-4 w-3/5 animate-pulse rounded-full bg-[var(--paper)]" />
                        </td>
                      ))}
                    </tr>
                  ))}
                {!loading &&
                  visible.map((tx) => (
                    <tr key={tx.key} className="transition-colors hover:bg-[var(--paper)]/60">
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-sm text-[var(--ink-soft)]">{tx.id}</td>
                      <td className="px-5 py-4 text-sm font-semibold">{tx.student}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-right text-sm font-semibold tabular-nums">{money(tx.amount)}</td>
                      <td className="px-5 py-4"><StatusBadge status={tx.status} /></td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{tx.date}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="divide-y divide-[var(--line)] md:hidden" aria-busy={loading}>
            {loading &&
              Array.from({ length: 3 }).map((_, i) => (
                <li key={i} className="p-4">
                  <div className="h-4 w-1/2 animate-pulse rounded-full bg-[var(--paper)]" />
                  <div className="mt-3 h-3 w-3/4 animate-pulse rounded-full bg-[var(--paper)]" />
                </li>
              ))}
            {!loading &&
              visible.map((tx) => (
                <li key={tx.key} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{tx.student}</p>
                      <p className="mt-0.5 truncate font-mono text-xs text-[var(--ink-soft)]">{tx.id}</p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums">{money(tx.amount)}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <StatusBadge status={tx.status} />
                    <span className="text-xs text-[var(--ink-soft)]">{tx.date}</span>
                  </div>
                </li>
              ))}
          </ul>

          {/* Empty state */}
          {!loading && visible.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <ReceiptText className="h-6 w-6" />
              </span>
              <h3 className="gx-display mt-5 text-2xl font-medium">{isFiltering ? "No payments match your search" : "No payments yet"}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
                {isFiltering ? "Try a different GX ID or name, or clear the status filter." : "Record a payment or send a payment request to see it here."}
              </p>
            </div>
          )}

          {!loading && visible.length > 0 && (
            <div className="flex items-center gap-2 border-t border-[var(--line)] px-5 py-4 text-sm text-[var(--ink-soft)]">
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Showing <span className="font-semibold text-[var(--ink)]">{visible.length}</span> {visible.length === 1 ? "payment" : "payments"}
            </div>
          )}
        </div>
      </div>

      {showRequestModal && <PaymentRequestModal onClose={() => setShowRequestModal(false)} onSuccess={fetchPayments} />}
      <RecordPaymentModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchPayments} />
    </div>
  );
}