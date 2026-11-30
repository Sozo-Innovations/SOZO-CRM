import { Plus, AlertCircle, Search, Users } from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AddStudentModal } from "../components/modals/AddStudentModal";
import { AgentAddLeadModal } from "../components/modals/AgentAddLeadModal";
import { adminApi, agentApi, amApi, counsellorApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

type Stage = { id: string; name: string; dot: string };

const pipelineStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-pipeline {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-pipeline .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-pipeline :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const stagePalette = ["#0F766E", "#14213D", "#7C3AED", "#DB2777", "#EA580C", "#CA8A04", "#16A34A", "#0891B2"];

export function PipelinePage() {
  const reduce = useReducedMotion();
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeStage, setActiveStage] = useState<string>("all");
  const role = localStorage.getItem("userRole") || "ADMIN";

  const [dynamicStages, setDynamicStages] = useState<Stage[]>([]);

  useEffect(() => {
    fetchPipeline();
  }, []);

  const fetchPipeline = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const currentRole = localStorage.getItem("userRole") || "ADMIN";
      let res: any;

      switch (currentRole) {
        case "AGENT":
          res = await agentApi.students.list();
          break;
        case "AGENT_MANAGER":
          res = await amApi.students.list();
          break;
        case "COUNSELLOR":
          res = await counsellorApi.getPipeline();
          break;
        default:
          res = await adminApi.students.getPipeline();
      }

      // Handle grouped data structure: [{ _id: 'StageName', students: [...] }, ...]
      const rawData = res.data || res.pipeline || [];
      let flatStudents: any[] = [];

      if (Array.isArray(rawData) && rawData.length > 0 && rawData[0].students) {
        setDynamicStages(
          rawData.map((group: any, idx: number) => ({
            id: (group._id || "Unknown").toLowerCase(),
            name: group._id || "Unknown",
            dot: stagePalette[idx % stagePalette.length],
          })),
        );
        flatStudents = rawData.flatMap((group: any) =>
          group.students.map((s: any) => ({
            ...s,
            stage: (s.pipelineStage || group._id || "").toLowerCase(),
          })),
        );
      } else {
        const studentData = res.data?.students || res.data || res.pipeline || [];
        flatStudents = Array.isArray(studentData) ? studentData : Object.values(studentData).flat();

        // Ensure stage is present for filtering
        flatStudents = flatStudents.map((s) => ({
          ...s,
          stage: (s.stage || s.pipelineStage || "lead").toLowerCase(),
        }));

        // Extract unique stages
        const uniqueStages = Array.from(new Set(flatStudents.map((s) => s.stage))) as string[];
        setDynamicStages(
          uniqueStages.map((stageId, idx) => ({
            id: stageId,
            name: stageId.charAt(0).toUpperCase() + stageId.slice(1),
            dot: stagePalette[idx % stagePalette.length],
          })),
        );
      }

      setStudents(flatStudents);
    } catch (err) {
      console.error("Failed to fetch pipeline:", err);
      setLoadError("We couldn't load the pipeline. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    students.forEach((s) => {
      counts[s.stage] = (counts[s.stage] || 0) + 1;
    });
    return counts;
  }, [students]);

  const visibleStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return students.filter((s) => {
      if (activeStage !== "all" && s.stage !== activeStage) return false;
      if (!term) return true;
      return [s.name, s.gxId, s.country, s.preferredCountry, s.interestedCountry]
        .filter(Boolean)
        .some((value: string) => String(value).toLowerCase().includes(term));
    });
  }, [students, activeStage, searchTerm]);

  const stageFor = (id: string) => dynamicStages.find((s) => s.id === id);

  return (
    <div className="gx-pipeline flex min-h-[calc(100vh-140px)] flex-col gap-6 text-[var(--ink)] antialiased">
      <style>{pipelineStyles}</style>

      {/* Header */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gx-display text-3xl font-medium">Student pipeline</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Follow every student from first lead to departure.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,118,110,0.7)] transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add lead
        </button>
      </header>

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </p>
          <button type="button" onClick={fetchPipeline} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">
            Retry
          </button>
        </div>
      )}

      {/* Stage filter strip */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--line)] bg-white p-4 lg:flex-row lg:items-center">
        <div role="group" aria-label="Filter by stage" className="flex flex-1 gap-2 overflow-x-auto pb-1">
          {[{ id: "all", name: "All students", dot: "#14213D" }, ...dynamicStages].map((stage) => {
            const isActive = activeStage === stage.id;
            const count = stage.id === "all" ? students.length : stageCounts[stage.id] || 0;
            return (
              <button
                key={stage.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveStage(stage.id)}
                className={`relative inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
                  isActive
                    ? "border-[var(--ink)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)] hover:border-[var(--ink)]/40 hover:text-[var(--ink)]"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="pipeline-stage-pill"
                    className="absolute inset-0 rounded-full bg-[var(--ink)]"
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                  />
                )}
                <span className="relative flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: stage.dot }} aria-hidden="true" />
                  {stage.name}
                  <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${isActive ? "bg-white/15" : "bg-[var(--paper)]"}`}>
                    {count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <label className="relative w-full lg:w-72">
          <span className="sr-only">Search students in the pipeline</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
          <SmoothInput
            type="text"
            value={searchTerm}
            onChange={(e: any) => setSearchTerm(e.target.value)}
            placeholder="Search name, ID, or country"
            className="w-full rounded-xl border border-[var(--line)] bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15"
          />
        </label>
      </div>

      {/* Table */}
      <section className="min-h-0 flex-1 overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        {loading ? (
          <div role="status" aria-live="polite" className="space-y-3 p-6">
            <span className="sr-only">Loading the pipeline…</span>
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-14 animate-pulse rounded-xl bg-[var(--paper)]" />
            ))}
          </div>
        ) : (
          <div className="max-h-[calc(100vh-340px)] overflow-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="sticky top-0 z-10 bg-[var(--paper)] text-xs font-semibold text-[var(--ink-soft)]">
                <tr>
                  <th scope="col" className="px-6 py-4">Student ID</th>
                  <th scope="col" className="px-6 py-4">Name</th>
                  <th scope="col" className="px-6 py-4">Country</th>
                  <th scope="col" className="px-6 py-4">Counsellor</th>
                  <th scope="col" className="px-6 py-4">Current stage</th>
                </tr>
              </thead>
              <AnimatePresence mode="wait" initial={false}>
                <motion.tbody
                  key={`${activeStage}-${searchTerm}`}
                  initial={reduce ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="divide-y divide-[var(--line)]"
                >
                  {visibleStudents.length > 0 ? (
                    visibleStudents.map((student, index) => {
                      const stage = stageFor(student.stage);
                      const country = student.country || student.preferredCountry || student.interestedCountry;
                      return (
                        <tr key={student._id ?? student.gxId ?? index} className="transition-colors hover:bg-[var(--paper)]/60">
                          <td className="whitespace-nowrap px-6 py-4 font-mono text-sm font-semibold text-[var(--ink-soft)]">
                            {student.gxId || student._id}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-sm font-semibold">{student.name}</td>
                          <td className="whitespace-nowrap px-6 py-4">
                            {country ? (
                              <span className="inline-flex rounded-full bg-[var(--paper)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)]">
                                {country}
                              </span>
                            ) : (
                              <span className="text-sm text-[var(--ink-soft)]">Not set</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4 text-sm">
                            {student.assignedCounsellor?.name || student.counsellor?.name ? (
                              <span>{student.assignedCounsellor?.name || student.counsellor?.name}</span>
                            ) : (
                              <span className="text-[var(--ink-soft)]">Unassigned</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4">
                            <span className="inline-flex items-center gap-2 text-sm font-semibold">
                              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: stage?.dot ?? "#CBD5E1" }} aria-hidden="true" />
                              {stage?.name || student.stage || "Unknown"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-6 py-16 text-center">
                        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--teal-tint)] text-[var(--teal)]">
                          <Users className="h-6 w-6" aria-hidden="true" />
                        </span>
                        <p className="font-semibold">
                          {students.length === 0 ? "No students in the pipeline yet" : "No students match these filters"}
                        </p>
                        <p className="mt-1 text-sm text-[var(--ink-soft)]">
                          {students.length === 0
                            ? "Add a lead to start tracking students here."
                            : "Try another stage or clear the search."}
                        </p>
                      </td>
                    </tr>
                  )}
                </motion.tbody>
              </AnimatePresence>
            </table>
          </div>
        )}
      </section>

      {role === "AGENT" || role === "AGENT_MANAGER" ? (
        <AgentAddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchPipeline} />
      ) : role === "TELECALLER" ? (
        <TelecallerAddLeadModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchPipeline} />
      ) : (
        <AddStudentModal isOpen={showAddModal} onClose={() => setShowAddModal(false)} onSuccess={fetchPipeline} />
      )}
    </div>
  );
}