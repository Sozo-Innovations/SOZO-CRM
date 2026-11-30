import { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Search, MessageCircle, Send, Loader2, ArrowLeft, AlertCircle } from "lucide-react";
import { counsellorApi, adminApi } from "../../lib/api";
import { SmoothInput } from "@/app/components/ui/smooth-input";

const messagesStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-messages {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-messages .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-messages :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 2px;
    border-radius: 10px;
  }
`;

const initialsOf = (name?: string) =>
  (name || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "ST";

const formatTime = (value: unknown) => {
  if (!value) return "";
  const parsed = new Date(value as string);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

export function MessagesPage() {
  const reduce = useReducedMotion();
  const [searchTerm, setSearchTerm] = useState("");
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchStudents();
  }, []);

  // Keep the newest message in view whenever the thread changes.
  const messageCount = selectedStudent?.messages?.length ?? 0;
  useEffect(() => {
    if (selectedStudent) {
      messagesEndRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    }
  }, [selectedStudent?._id, messageCount, reduce]);

  const fetchStudents = async () => {
    setLoading(true);
    setLoadError("");
    try {
      // Fetch list of students
      const res = await counsellorApi.getMyStudents();
      const studentList = res.data || [];
      setStudents(studentList);

      if (studentList.length > 0 && !selectedStudent) {
        // Fetch full details for the first student (to get messages)
        const firstRes = await adminApi.students.get(studentList[0]._id);
        setSelectedStudent(firstRes.data);
      }
    } catch (err) {
      console.error("Failed to fetch students:", err);
      setLoadError("We couldn't load your students. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectStudent = async (student: any) => {
    setSendError("");
    try {
      const res = await adminApi.students.get(student._id);
      setSelectedStudent(res.data);
    } catch (err) {
      console.error("Failed to fetch student details:", err);
      setSelectedStudent(student); // Fallback to list data
    }
  };

  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedStudent || sending) return;

    setSending(true);
    setSendError("");
    try {
      await (counsellorApi as any).sendMessage(selectedStudent._id, { message: messageInput });
      setMessageInput("");
      // Refresh student data to show new message
      const res = await adminApi.students.get(selectedStudent._id);
      setSelectedStudent(res.data);
    } catch (err) {
      console.error("Failed to send message:", err);
      // The draft stays in the box so nothing is lost.
      setSendError("That message didn't send. Your draft is still here, so you can try again.");
    } finally {
      setSending(false);
    }
  };

  const handleWhatsAppChat = (phone: string) => {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^\d+]/g, "");
    const finalPhone = cleanPhone.startsWith("+") ? cleanPhone.substring(1) : cleanPhone;
    window.open(`https://wa.me/${finalPhone}`, "_blank", "noopener,noreferrer");
  };

  const term = searchTerm.trim().toLowerCase();
  const filteredStudents = students.filter(
    (s) => s.name?.toLowerCase().includes(term) || s.gxId?.toLowerCase().includes(term),
  );

  return (
    <div className="gx-messages p-4 text-[var(--ink)] antialiased sm:p-6">
      <style>{messagesStyles}</style>

      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="gx-display text-3xl font-medium">Messages</h1>
          <p className="mt-2 text-sm text-[var(--ink-soft)]">Chat with the students assigned to you.</p>
        </div>
        {selectedStudent?.phone && (
          <button
            type="button"
            onClick={() => handleWhatsAppChat(selectedStudent.phone)}
            className="hidden min-h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-4 text-sm font-semibold transition hover:border-[#25D366] hover:text-[#128C7E] md:inline-flex"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Continue on WhatsApp
          </button>
        )}
      </header>

      <div className="flex h-[calc(100vh-220px)] min-h-[480px] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        {/* Student list */}
        <aside
          className={`${selectedStudent ? "hidden md:flex" : "flex"} w-full flex-col border-r border-[var(--line)] md:w-80`}
        >
          <div className="border-b border-[var(--line)] p-4">
            <label className="relative block">
              <span className="sr-only">Search your students</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-soft)]" aria-hidden="true" />
              <SmoothInput
                type="text"
                placeholder="Search by name or ID"
                value={searchTerm}
                onChange={(e: any) => setSearchTerm(e.target.value)}
                className="w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[var(--teal)] focus:ring-4 focus:ring-[var(--teal)]/15"
              />
            </label>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loadError && (
              <div role="alert" className="m-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">
                <p>{loadError}</p>
                <button type="button" onClick={fetchStudents} className="mt-2 min-h-11 font-semibold underline underline-offset-4">
                  Try again
                </button>
              </div>
            )}

            {loading ? (
              <div role="status" aria-live="polite" className="space-y-3 p-4">
                <span className="sr-only">Loading students…</span>
                {[0, 1, 2, 3].map((item) => (
                  <div key={item} className="flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 animate-pulse rounded-full bg-[var(--paper)]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--paper)]" />
                      <div className="h-2.5 w-1/2 animate-pulse rounded bg-[var(--paper)]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredStudents.length > 0 ? (
              <ul className="p-2">
                {filteredStudents.map((student, index) => {
                  const isSelected = selectedStudent?._id === student._id;
                  return (
                    <motion.li
                      key={student._id}
                      initial={reduce ? false : { opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.3) }}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectStudent(student)}
                        aria-current={isSelected ? "true" : undefined}
                        className={`relative flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${
                          isSelected ? "" : "hover:bg-[var(--paper)]"
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="messages-selected"
                            className="absolute inset-0 rounded-xl bg-[var(--teal-tint)]"
                            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }}
                          />
                        )}
                        <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-sm font-semibold text-white">
                          {initialsOf(student.name)}
                        </span>
                        <span className="relative min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{student.name}</span>
                          <span className="block truncate font-mono text-xs text-[var(--ink-soft)]">{student.gxId}</span>
                        </span>
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
            ) : (
              <div className="p-10 text-center">
                <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-soft)]">
                  <Search className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-semibold">No students found</p>
                <p className="mt-1 text-sm text-[var(--ink-soft)]">Try a different name or ID.</p>
              </div>
            )}
          </div>
        </aside>

        {/* Conversation */}
        <section className={`${selectedStudent ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col bg-[var(--paper)]`}>
          {selectedStudent ? (
            <>
              <header className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-white px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    aria-label="Back to student list"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--ink-soft)] transition hover:bg-[var(--paper)] md:hidden"
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-sm font-semibold text-white">
                    {initialsOf(selectedStudent.name)}
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold">{selectedStudent.name}</h2>
                    <p className="truncate text-xs text-[var(--ink-soft)]">
                      {selectedStudent.pipelineStage ? selectedStudent.pipelineStage.replace(/[_-]/g, " ") : "Student"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="hidden text-right sm:block">
                    <span className="block text-[11px] text-[var(--ink-soft)]">Student ID</span>
                    <span className="block font-mono text-xs font-semibold">{selectedStudent.gxId}</span>
                  </span>
                  {selectedStudent.phone && (
                    <button
                      type="button"
                      onClick={() => handleWhatsAppChat(selectedStudent.phone)}
                      aria-label="Open WhatsApp chat"
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--line)] text-[var(--ink-soft)] transition hover:border-[#25D366] hover:text-[#128C7E] md:hidden"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </header>

              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                {selectedStudent.messages && selectedStudent.messages.length > 0 ? (
                  <AnimatePresence initial={false}>
                    {selectedStudent.messages.map((msg: any, index: number) => {
                      const isMe = msg.senderRole === "COUNSELLOR" || msg.senderRole === "ADMIN";
                      return (
                        <motion.div
                          key={msg._id ?? index}
                          initial={reduce ? false : { opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                          className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <div className={`flex max-w-[82%] flex-col sm:max-w-[70%] ${isMe ? "items-end" : "items-start"}`}>
                            <div
                              className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
                                isMe
                                  ? "rounded-br-md bg-[var(--ink)] text-white"
                                  : "rounded-bl-md border border-[var(--line)] bg-white text-[var(--ink)]"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            </div>
                            <time className="mt-1.5 px-1 text-[11px] text-[var(--ink-soft)] tabular-nums">
                              {formatTime(msg.timestamp)}
                            </time>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-center">
                    <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-white text-[var(--teal)] ring-1 ring-[var(--line)]">
                      <MessageCircle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <p className="font-semibold">No messages yet</p>
                    <p className="mt-1 text-sm text-[var(--ink-soft)]">Say hello to get the conversation started.</p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              <footer className="border-t border-[var(--line)] bg-white p-4">
                {sendError && (
                  <p role="alert" className="mb-3 flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {sendError}
                  </p>
                )}
                <div className="flex items-end gap-2 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-2 transition focus-within:border-[var(--teal)] focus-within:ring-4 focus-within:ring-[var(--teal)]/15">
                  <label className="min-w-0 flex-1">
                    <span className="sr-only">Message</span>
                    <textarea
                      value={messageInput}
                      onChange={(e) => setMessageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Write a message"
                      rows={1}
                      className="max-h-32 w-full resize-none bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-[var(--ink-soft)]/70"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleSendMessage}
                    disabled={!messageInput.trim() || sending}
                    aria-label="Send message"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--teal)] text-white transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-40 active:scale-95"
                  >
                    {sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Send className="h-5 w-5" aria-hidden="true" />}
                  </button>
                </div>
                <p className="mt-2 px-1 text-xs text-[var(--ink-soft)]">Press Enter to send. Use Shift + Enter for a new line.</p>
              </footer>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <span className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-[var(--teal)] shadow-sm ring-1 ring-[var(--line)]">
                <MessageCircle className="h-9 w-9" aria-hidden="true" />
              </span>
              <h2 className="gx-display text-2xl font-medium">Choose a conversation</h2>
              <p className="mt-2 max-w-xs text-sm leading-6 text-[var(--ink-soft)]">
                Pick a student from the list to read their messages and reply.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}