import { useState, useEffect, useMemo, useCallback, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Video, Clock, ExternalLink, Plus, X, AlertCircle, CalendarDays } from "lucide-react";
import { supportApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

const TOPIC_TYPES = [
  "Weekly policy updates",
  "Visa rejection case breakdowns",
  "Real cost analysis videos",
  "“Mistakes parents make” series",
  "Interview mock highlights",
  "Other",
];

const webinarStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-webinars {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-webinars .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-webinars :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const fieldClass =
  "w-full rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm text-[var(--ink)] outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15";

const emptyForm = {
  title: "",
  topicType: "Other",
  meetingLink: "",
  scheduledFor: "",
  description: "",
};

function parseDate(value: unknown): Date | null {
  if (!value) return null;
  const parsed = new Date(value as string);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function WebinarsPage() {
  const reduce = useReducedMotion();
  const [webinars, setWebinars] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const role = localStorage.getItem("userRole");
  const canCreate = role === "ADMIN" || role === "COUNSELLOR";

  const [formData, setFormData] = useState(emptyForm);

  const fetchWebinars = useCallback(async () => {
    setLoadError("");
    try {
      const res: any = await supportApi.getWebinars();
      const data = Array.isArray(res) ? res : res.data || res.webinars || [];
      setWebinars(data);
    } catch (err) {
      console.error("Failed to fetch webinars", err);
      setLoadError("We couldn't load webinars. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWebinars();
  }, [fetchWebinars]);

  // Close the dialog with Escape, unless a save is in progress.
  useEffect(() => {
    if (!showCreateModal) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) setShowCreateModal(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCreateModal, isSubmitting]);

  const handleCreateWebinar = async (e: FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError("");
    try {
      await supportApi.createWebinar(formData);
      setShowCreateModal(false);
      setFormData(emptyForm);
      fetchWebinars();
    } catch (err) {
      console.error("Failed to create webinar", err);
      setSubmitError("We couldn't schedule this webinar. Check the fields and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const now = Date.now();
  const { upcoming, past } = useMemo(() => {
    const withDates = webinars.map((session) => ({ session, date: parseDate(session.scheduledFor) }));
    const upcomingList = withDates
      .filter((item) => !item.date || item.date.getTime() >= now)
      .sort((a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity))
      .map((item) => item.session);
    const pastList = withDates
      .filter((item) => item.date && item.date.getTime() < now)
      .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0))
      .map((item) => item.session);
    return { upcoming: upcomingList, past: pastList };
  }, [webinars, now]);

  const visible = tab === "upcoming" ? upcoming : past;

  if (loading) {
    return (
      <div className="gx-webinars p-4 sm:p-6">
        <style>{webinarStyles}</style>
        <div role="status" aria-live="polite" className="space-y-4">
          <span className="sr-only">Loading webinars…</span>
          {[0, 1].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-2xl bg-[var(--paper)]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="gx-webinars mx-auto p-4 text-[var(--ink)] antialiased sm:p-6 lg:max-w-5xl">
      <style>{webinarStyles}</style>

      {/* Header */}
      <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gx-display text-3xl font-medium">Webinars</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[var(--ink-soft)]">
            Join live sessions with experts and bring the latest guidance to your students.
          </p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setSubmitError("");
              setShowCreateModal(true);
            }}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(15,118,110,0.7)] transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Schedule webinar
          </button>
        )}
      </header>

      {loadError && (
        <div role="alert" className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="flex items-center gap-2 text-sm text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </p>
          <button type="button" onClick={fetchWebinars} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100">
            Retry
          </button>
        </div>
      )}

      {/* Tabs */}
      <div role="tablist" aria-label="Webinar schedule" className="mb-6 inline-flex rounded-full border border-[var(--line)] bg-white p-1">
        {(
          [
            { id: "upcoming", label: "Upcoming", count: upcoming.length },
            { id: "past", label: "Past", count: past.length },
          ] as const
        ).map((item) => {
          const isActive = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(item.id)}
              className="relative inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition"
            >
              {isActive && (
                <motion.span
                  layoutId="webinar-tab"
                  className="absolute inset-0 rounded-full bg-[var(--ink)]"
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <span className={`relative ${isActive ? "text-white" : "text-[var(--ink-soft)]"}`}>{item.label}</span>
              <span className={`relative rounded-full px-2 py-0.5 text-xs tabular-nums ${isActive ? "bg-white/15 text-white" : "bg-[var(--paper)] text-[var(--ink-soft)]"}`}>
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* List */}
      <ul className="space-y-4">
        <AnimatePresence initial={false}>
          {visible.map((session, index) => {
            const date = parseDate(session.scheduledFor);
            const isPast = date ? date.getTime() < now : false;
            return (
              <motion.li
                key={session._id || session.id || index}
                layout={!reduce}
                initial={reduce ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.2) }}
              >
                <article className="group flex flex-col gap-6 rounded-2xl border border-[var(--line)] bg-white p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/5 sm:flex-row sm:items-center sm:p-6">
                  {/* Date tile */}
                  <div
                    className={`flex w-full shrink-0 items-center justify-center rounded-2xl p-4 sm:w-24 sm:flex-col ${
                      isPast ? "bg-[var(--paper)]" : "bg-[var(--teal-tint)]"
                    }`}
                  >
                    {date ? (
                      <div className="flex items-baseline gap-2 text-center sm:flex-col sm:gap-0">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-soft)]">
                          {date.toLocaleString(undefined, { month: "short" })}
                        </span>
                        <span className="gx-display text-3xl font-medium tabular-nums">{date.getDate()}</span>
                      </div>
                    ) : (
                      <CalendarDays className="h-7 w-7 text-[var(--ink-soft)]" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--paper)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink)]">
                        {session.topicType || "General"}
                      </span>
                      {isPast && <span className="text-xs font-semibold text-[var(--ink-soft)]">Ended</span>}
                    </div>

                    <h2 className="text-lg font-semibold leading-snug">{session.title}</h2>

                    <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-[var(--ink-soft)]">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                        {date ? date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Time to be confirmed"}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Video className="h-4 w-4 text-rose-600" aria-hidden="true" />
                        Online session
                      </span>
                    </div>

                    {session.description && (
                      <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--ink-soft)]">{session.description}</p>
                    )}
                  </div>

                  <div className="w-full sm:w-auto sm:shrink-0">
                    {isPast ? (
                      <span className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--paper)] px-5 text-sm font-semibold text-[var(--ink-soft)] sm:w-auto">
                        Session ended
                      </span>
                    ) : session.meetingLink ? (
                      <a
                        href={session.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-5 text-sm font-semibold text-white transition hover:bg-[#0B1730] sm:w-auto"
                      >
                        Join meeting
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-dashed border-[var(--line)] px-5 text-sm text-[var(--ink-soft)] sm:w-auto">
                        Link coming soon
                      </span>
                    )}
                  </div>
                </article>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {visible.length === 0 && !loadError && (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white px-6 py-16 text-center">
          <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--teal-tint)] text-[var(--teal)]">
            <Video className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="gx-display text-2xl font-medium">
            {tab === "upcoming" ? "No upcoming webinars" : "No past webinars yet"}
          </h2>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">
            {tab === "upcoming" ? "Check back soon for newly scheduled sessions." : "Sessions you've run will appear here."}
          </p>
        </div>
      )}

      {/* Schedule dialog */}
      <AnimatePresence>
        {showCreateModal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--ink)]/50 p-4 backdrop-blur-sm"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !isSubmitting && setShowCreateModal(false)}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="schedule-webinar-title"
              initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="my-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              <header className="flex items-center justify-between gap-4 border-b border-[var(--line)] bg-[var(--paper)] px-6 py-5">
                <div>
                  <h2 id="schedule-webinar-title" className="gx-display text-xl font-medium">Schedule a webinar</h2>
                  <p className="mt-1 text-sm text-[var(--ink-soft)]">Students and teams will see it in their schedule.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isSubmitting}
                  aria-label="Close schedule form"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink-soft)] transition hover:bg-[var(--line)] hover:text-[var(--ink)] disabled:opacity-50"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </header>

              <form onSubmit={handleCreateWebinar} className="max-h-[78vh] space-y-5 overflow-y-auto p-6">
                <label className="block text-sm font-semibold">
                  Webinar title
                  <SmoothInput
                    required
                    type="text"
                    className={`mt-2 ${fieldClass}`}
                    placeholder="e.g. Masterclass: UK student visa decoded"
                    value={formData.title}
                    onChange={(e: any) => setFormData({ ...formData, title: e.target.value })}
                  />
                </label>

                <label className="block text-sm font-semibold">
                  Topic
                  <select
                    required
                    className={`mt-2 ${fieldClass}`}
                    value={formData.topicType}
                    onChange={(e) => setFormData({ ...formData, topicType: e.target.value })}
                  >
                    {TOPIC_TYPES.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-semibold">
                    Date and time
                    <SmoothInput
                      required
                      type="datetime-local"
                      className={`mt-2 ${fieldClass}`}
                      value={formData.scheduledFor}
                      onChange={(e: any) => setFormData({ ...formData, scheduledFor: e.target.value })}
                    />
                  </label>
                  <label className="block text-sm font-semibold">
                    Meeting link
                    <SmoothInput
                      required
                      type="url"
                      className={`mt-2 ${fieldClass}`}
                      placeholder="Zoom or Google Meet URL"
                      value={formData.meetingLink}
                      onChange={(e: any) => setFormData({ ...formData, meetingLink: e.target.value })}
                    />
                  </label>
                </div>

                <label className="block text-sm font-semibold">
                  Description <span className="font-normal text-[var(--ink-soft)]">(optional)</span>
                  <textarea
                    rows={3}
                    className={`mt-2 resize-none ${fieldClass}`}
                    placeholder="A short overview of what will be covered"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </label>

                {submitError && (
                  <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {submitError}
                  </p>
                )}

                <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    disabled={isSubmitting}
                    className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-[var(--line)] font-semibold transition hover:border-[var(--ink)]/40 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-[var(--teal)] font-semibold text-white transition hover:bg-[#0B5C56] disabled:cursor-wait disabled:opacity-70"
                  >
                    {isSubmitting ? "Scheduling…" : "Schedule webinar"}
                  </button>
                </div>
              </form>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}