import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2,
  Download,
  FileText,
  GraduationCap,
  Plane,
  Plus,
  Search,
  Trash2,
  UserRoundSearch,
  Users,
} from "lucide-react";
import { AddStudentModal } from "../components/modals/AddStudentModal";
import { AgentAddLeadModal } from "../components/modals/AgentAddLeadModal";
import { studentApi, adminApi, agentApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type Student = {
  id: string | number;
  name: string;
  phone: string;
  country: string;
  course: string;
  university: string;
  agent: string;
  status: string;
  enrollmentDate: string;
};

const columns = ["Student", "Phone", "Country", "Course", "University", "Agent", "Status", "Enrolled", ""];

/* Status badge colours, kept inside the landing page palette */
function statusClass(status: string) {
  const s = status.toLowerCase();
  if (/(enrol|visa approved|approved|complete|alumni)/.test(s)) return "bg-[var(--teal-tint)] text-[var(--teal)]";
  if (/(reject|declin|lost|cancel|refus)/.test(s)) return "bg-rose-50 text-rose-700";
  if (/(appl|visa|offer|document|process|submit)/.test(s)) return "bg-amber-50 text-amber-800";
  return "bg-[var(--paper)] text-[var(--ink-soft)]";
}

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

export function StudentsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showAddModal, setShowAddModal] = useState(false);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, enrolledThisMonth: 0, visaApproved: 0, activeApps: 0 });

  const role = localStorage.getItem("userRole") || "ADMIN";
  const isAdmin = role === "ADMIN";
  const isAgent = role === "AGENT" || role === "AGENT_MANAGER";

  useEffect(() => {
    if (isAdmin) fetchStats();
  }, [role]);

  // Search now actually re-queries the API (debounced); before, it only ran on first load.
  useEffect(() => {
    const timer = setTimeout(fetchStudents, searchTerm ? 300 : 0);
    return () => clearTimeout(timer);
  }, [role, searchTerm]);

  const fetchStats = async () => {
    try {
      const res = await adminApi.dashboard.getSummary();
      setStats({
        total: res.data?.activeStudents || 0,
        enrolledThisMonth: res.data?.enrolledThisMonth || 0,
        visaApproved: res.data?.visaApproved || 0,
        activeApps: res.data?.applicationsSubmitted || 0,
      });
    } catch (err) {
      console.error("Failed to fetch admin stats", err);
    }
  };

  const fetchStudents = async () => {
    setLoading(true);
    try {
      let res: any;
      if (isAdmin) res = await adminApi.students.list({ search: searchTerm });
      else if (isAgent) res = await agentApi.students.list({ search: searchTerm });
      else res = await studentApi.getStudents();

      const rawStudents = res.data?.students || res.students || res.data || [];
      const mapped: Student[] = rawStudents.map((s: any, index: number) => ({
        id: s._id || s.id || index + 2000,
        name: s.name || "Unknown",
        phone: s.phone || "-",
        country: s.country || s.preferredCountry || s.interestedCountry || "-",
        course: s.course || s.program || s.interestedProgram || "-",
        university: s.university || s.interestedUniversity || "-",
        agent: s.agent || "-",
        status: s.pipelineStage || s.stage || s.status || "Lead",
        enrollmentDate: s.enrollmentDate ? new Date(s.enrollmentDate).toISOString().split("T")[0] : "-",
      }));
      setStudents(mapped);

      if (!isAdmin) {
        if (res.data?.stats) {
          setStats({
            total: res.data.total || mapped.length,
            enrolledThisMonth: res.data.stats.enrolledThisMonth || res.data.stats.totalStudentsEnrolledThisMonth || 0,
            visaApproved: res.data.stats.visaApproved || 0,
            activeApps: res.data.stats.activeApplications || 0,
          });
        } else {
          setStats((prev) => ({ ...prev, total: mapped.length }));
        }
      }
    } catch (err) {
      console.error("Failed to load students from API", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string | number) => {
    if (!window.confirm("Delete this student? This can't be undone.")) return;
    try {
      await studentApi.deleteStudent(String(id));
      fetchStudents();
    } catch (err) {
      console.error("Failed to delete student:", err);
      alert("We couldn't delete this student. Please try again.");
    }
  };

  const statusOptions = useMemo(() => ["All", ...Array.from(new Set(students.map((s) => s.status)))], [students]);
  const visible = statusFilter === "All" ? students : students.filter((s) => s.status === statusFilter);

  const exportCsv = () => {
    const rows = [columns.slice(0, -1), ...visible.map((s) => [s.name, s.phone, s.country, s.course, s.university, s.agent, s.status, s.enrollmentDate])];
    const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `students-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const statCards = [
    { label: "Total students", value: stats.total, icon: Users },
    { label: "Enrolled this month", value: stats.enrolledThisMonth, icon: GraduationCap },
    { label: "Visa approved", value: stats.visaApproved, icon: Plane },
    { label: "Active applications", value: stats.activeApps, icon: FileText },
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
            <h1 className="gx-display text-3xl font-medium sm:text-4xl">Students</h1>
            <p className="mt-2 text-[15px] text-[var(--ink-soft)]">Track converted students, their applications, and enrollments.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-[#0B5C56]"
          >
            <Plus className="h-4 w-4" />
            {isAgent ? "Add lead" : "Add student"}
          </button>
        </div>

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
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-[var(--line)] p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <SmoothInput
                type="text"
                placeholder="Search by name or university"
                aria-label="Search students"
                value={searchTerm}
                onChange={(e: any) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] bg-white py-3 pl-11 pr-4 text-[15px] text-[var(--ink)] outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
              />
            </div>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-11 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-medium text-[var(--ink)] outline-none transition hover:border-slate-300 focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/10"
            >
              {statusOptions.map((option) => (
                <option key={option} value={option}>
                  {option === "All" ? "All statuses" : option}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={exportCsv}
              disabled={visible.length === 0}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--ink)]/20 px-5 text-sm font-semibold transition hover:border-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>
          </div>

          {/* Desktop table */}
          <div className="relative hidden overflow-x-auto md:block" aria-busy={loading}>
            <table className="w-full min-w-[960px]">
              <thead className="bg-[var(--paper)]">
                <tr>
                  {columns.map((col, i) => (
                    <th key={i} scope="col" className="whitespace-nowrap px-5 py-3.5 text-left text-xs font-semibold text-[var(--ink-soft)]">
                      {col || <span className="sr-only">Actions</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {loading &&
                  Array.from({ length: 5 }).map((_, row) => (
                    <tr key={`sk-${row}`}>
                      {columns.map((_, cell) => (
                        <td key={cell} className="px-5 py-4">
                          <div className="h-4 animate-pulse rounded-full bg-[var(--paper)]" style={{ width: cell === 0 ? "70%" : "55%" }} />
                        </td>
                      ))}
                    </tr>
                  ))}

                {!loading &&
                  visible.map((student) => (
                    <tr key={student.id} className="transition-colors hover:bg-[var(--paper)]/60">
                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(student.name)}</span>
                          <Link to={`/students/${student.id}`} className="text-sm font-semibold text-[var(--ink)] hover:text-[var(--teal)]">
                            {student.name}
                          </Link>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{student.phone}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{student.country}</td>
                      <td className="max-w-[180px] truncate px-5 py-4 text-sm text-[var(--ink-soft)]" title={student.course}>{student.course}</td>
                      <td className="max-w-[200px] truncate px-5 py-4 text-sm text-[var(--ink-soft)]" title={student.university}>{student.university}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{student.agent}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusClass(student.status)}`}>{student.status}</span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-sm text-[var(--ink-soft)]">{student.enrollmentDate}</td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <Link to={`/students/${student.id}`} className="rounded-full border border-[var(--ink)]/20 px-4 py-1.5 text-sm font-semibold transition hover:border-[var(--ink)]">
                            View
                          </Link>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleDelete(student.id)}
                              aria-label={`Delete ${student.name}`}
                              className="grid h-9 w-9 place-items-center rounded-full text-[var(--ink-soft)] transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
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
              visible.map((student) => (
                <li key={student.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--teal-tint)] text-xs font-bold text-[var(--teal)]">{initials(student.name)}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{student.name}</p>
                        <p className="truncate text-xs text-[var(--ink-soft)]">{student.phone}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${statusClass(student.status)}`}>{student.status}</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {[
                      ["Country", student.country],
                      ["Course", student.course],
                      ["University", student.university],
                      ["Agent", student.agent],
                    ].map(([label, value]) => (
                      <div key={label} className="min-w-0">
                        <dt className="text-[var(--ink-soft)]">{label}</dt>
                        <dd className="truncate font-semibold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4 flex items-center gap-2">
                    <Link to={`/students/${student.id}`} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full border border-[var(--ink)]/20 text-sm font-semibold">
                      View student
                    </Link>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleDelete(student.id)}
                        aria-label={`Delete ${student.name}`}
                        className="grid h-10 w-10 place-items-center rounded-full text-[var(--ink-soft)] hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ul>

          {/* Empty state */}
          {!loading && visible.length === 0 && (
            <div className="flex flex-col items-center px-6 py-16 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--teal-tint)] text-[var(--teal)]">
                <UserRoundSearch className="h-6 w-6" />
              </span>
              <h3 className="gx-display mt-5 text-2xl font-medium">{searchTerm || statusFilter !== "All" ? "No students match your search" : "No students yet"}</h3>
              <p className="mt-2 max-w-sm text-sm leading-6 text-[var(--ink-soft)]">
                {searchTerm || statusFilter !== "All" ? "Try a different name or university, or clear the status filter." : `Add your first ${isAgent ? "lead" : "student"} to start tracking their journey.`}
              </p>
              {!searchTerm && statusFilter === "All" && (
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--teal)] px-6 text-sm font-semibold text-white transition hover:bg-[#0B5C56]"
                >
                  <Plus className="h-4 w-4" />
                  {isAgent ? "Add lead" : "Add student"}
                </button>
              )}
            </div>
          )}

          {/* Footer */}
          {!loading && visible.length > 0 && (
            <div className="flex items-center gap-2 border-t border-[var(--line)] px-5 py-4 text-sm text-[var(--ink-soft)]">
              <CheckCircle2 className="h-4 w-4 text-[var(--teal)]" />
              Showing <span className="font-semibold text-[var(--ink)]">{visible.length}</span> {visible.length === 1 ? "student" : "students"}
            </div>
          )}
        </div>
      </div>

      {isAgent ? (
        <AgentAddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchStudents} />
      ) : (
        <AddStudentModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} />
      )}
    </div>
  );
}