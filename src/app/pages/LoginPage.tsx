import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, Link, useLocation } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { authApi } from "../../lib/api";
import { Eye, EyeOff, Loader2, LogOut, Lock, User } from "lucide-react";
import { toast } from "sonner";

type UserRole = "ADMIN" | "TELECALLER" | "COUNSELLOR" | "SUPER_ADMIN";

const fieldClass =
  "block w-full rounded-xl border border-[var(--line)] bg-white py-3.5 pr-4 text-base text-[var(--ink)] placeholder:text-slate-400 outline-none transition duration-200 hover:border-slate-300 focus:border-[var(--teal)] focus:shadow-[0_0_0_4px_rgba(15,118,110,0.12)]";

const stages = ["Enquiry", "Application", "Visa", "Enrolled"];
const headline = "Run every student's journey from one place.".split(" ");

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.15 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

/** Decorative preview of the student pipeline. Illustrative only, so it is hidden from assistive tech. */
function PipelinePreview() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const id = window.setInterval(() => setActive((step) => (step + 1) % stages.length), 2200);
    return () => window.clearInterval(id);
  }, [reduce]);

  const progress = active / (stages.length - 1);

  return (
    <motion.div
      aria-hidden="true"
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, delay: 0.4, ease: "easeOut" }}
      className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30 backdrop-blur-md"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-white/70">Student pipeline</p>
        <span className="flex items-center gap-2 text-xs text-white/50">
          <span className="relative flex h-2 w-2">
            {!reduce && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--teal)] opacity-60" />}
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--teal)]" />
          </span>
          Live
        </span>
      </div>

      <div className="relative mt-8 flex justify-between">
        <div className="absolute left-[12%] right-[12%] top-[18px] h-px bg-white/10" />
        <motion.div
          className="absolute left-[12%] right-[12%] top-[18px] h-px origin-left bg-[var(--teal)]"
          initial={false}
          animate={{ scaleX: progress }}
          transition={{ duration: reduce ? 0 : 0.7, ease: "easeInOut" }}
        />

        {stages.map((label, index) => {
          const isReached = index <= active;
          const isCurrent = index === active;
          return (
            <div key={label} className="relative z-10 flex flex-1 flex-col items-center gap-3">
              <motion.span
                animate={{
                  scale: isCurrent ? 1.12 : 1,
                  backgroundColor: isReached ? "#0F766E" : "#14213D",
                }}
                transition={{ duration: 0.4 }}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white ring-4 ring-[#14213D] ${
                  isCurrent ? "shadow-[0_0_0_6px_rgba(15,118,110,0.25)]" : ""
                }`}
              >
                {index + 1}
              </motion.span>
              <span className={`text-xs transition-colors duration-300 ${isCurrent ? "text-white" : "text-white/50"}`}>
                {label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-8 space-y-2.5 border-t border-white/10 pt-5">
        {[72, 48, 88].map((width, index) => (
          <div key={width} className="h-2 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#0F766E] to-[#2DD4BF]"
              initial={{ width: 0 }}
              animate={{ width: `${width}%` }}
              transition={{ duration: 1.1, delay: 0.9 + index * 0.15, ease: "easeOut" }}
            />
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function LoginPage() {
  const location = useLocation();
  const reduce = useReducedMotion();
  const [gxId, setGxId] = useState((location.state as { identifier?: string } | null)?.identifier || "");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role] = useState<UserRole>("ADMIN");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [alreadyLoggedIn, setAlreadyLoggedIn] = useState(false);
  const [forceLoggingOut, setForceLoggingOut] = useState(false);
  const navigate = useNavigate();

  const doLogin = async () => {
    setError("");
    setAlreadyLoggedIn(false);
    setLoading(true);

    try {
      // Detect if input is email or gxId
      const isEmail = gxId.includes("@");
      const query = new URLSearchParams(location.search);
      const consultancyShortCode = query.get("consultancyShortCode") || undefined;
      const requestedWorkspaceSlug = query.get("workspaceSlug") || undefined;
      const loginData = isEmail
        ? { email: gxId, password, consultancyShortCode, workspaceSlug: requestedWorkspaceSlug }
        : { gxId, password, consultancyShortCode, workspaceSlug: requestedWorkspaceSlug };

      const result: any = await authApi.login(loginData);

      const data = result.data || result;
      const accessToken = data?.accessToken || result.token || result.access_token;

      if (!accessToken) {
        throw new Error("Login failed: Access token not provided.");
      }

      localStorage.setItem("token", accessToken);

      const userData = data.user || data;
      const workspaceSlug = userData.workspaceSlug || new URLSearchParams(location.search).get("workspaceSlug");
      if (workspaceSlug) localStorage.setItem("workspaceSlug", workspaceSlug);
      // Check multiple locations the backend might put the role
      const actualRole = (
        userData.role ||
        result.role ||
        data.role ||
        result.data?.role
      ) || role;
      localStorage.setItem("userRole", actualRole);

      if (userData) {
        localStorage.setItem("userName", userData.name || userData.fullName || "");
        localStorage.setItem("gxId", userData.gxId || "");
        localStorage.setItem("userId", userData._id || userData.id || "");
      }

      if (userData.isFirstLogin || userData.mustChangePassword) {
        toast.success("Welcome! For your security, please change your password.");
        switch (actualRole) {
          case "SUPER_ADMIN":
            navigate("/platform-owner");
            break;
          default:
            navigate(workspaceSlug ? `/workspace/${encodeURIComponent(workspaceSlug)}/settings?tab=security` : "/settings?tab=security");
        }
      } else {
        // Unified Role-Based Redirects
        switch (actualRole) {
          case "SUPER_ADMIN":
            navigate("/platform-owner");
            break;
          case "ADMIN":
          case "TELECALLER":
          case "COUNSELLOR":
            navigate(workspaceSlug ? `/workspace/${encodeURIComponent(workspaceSlug)}/dashboard` : "/dashboard");
            break;
          default:
            navigate(workspaceSlug ? `/workspace/${encodeURIComponent(workspaceSlug)}/dashboard` : "/dashboard");
        }
      }
    } catch (err: any) {
      if (err?.code === "ALREADY_LOGGED_IN") {
        setAlreadyLoggedIn(true);
        setError(err.message || "You are already logged in on another device. Please logout first.");
      } else {
        setAlreadyLoggedIn(false);
        setError(err.message || "Invalid credentials. Please check your GX ID and password.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    await doLogin();
  };

  const handleForceLogout = async () => {
    setForceLoggingOut(true);
    try {
      const query = new URLSearchParams(location.search);
      await authApi.forceLogout({ identifier: gxId, password, workspaceSlug: query.get("workspaceSlug") || undefined, consultancyShortCode: query.get("consultancyShortCode") || undefined });
      toast.success("Logged out from all devices. Signing you in…");
      setAlreadyLoggedIn(false);
      setError("");
      // Automatically retry login now that sessions are cleared
      await doLogin();
    } catch (err: any) {
      toast.error(err.message || "Failed to logout from all devices. Please try again.");
    } finally {
      setForceLoggingOut(false);
    }
  };

  return (
    <div className="gx-root grid min-h-screen bg-white text-[var(--ink)] antialiased lg:grid-cols-2">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root {
          --ink: #14213D;
          --ink-soft: #4B5566;
          --paper: #F7F4EE;
          --line: #E4DED3;
          --teal: #0F766E;
          --teal-tint: #E3F1EE;
          --amber: #F2B544;
          font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
        }
        .gx-display {
          font-family: 'Fraunces', Georgia, serif;
          letter-spacing: -0.02em;
        }
        .gx-root :focus-visible {
          outline: 3px solid var(--teal);
          outline-offset: 3px;
          border-radius: 8px;
        }
      `}</style>

      {/* Left panel: brand and preview (desktop only) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[var(--ink)] p-12 text-white lg:flex xl:p-16">
        {/* Dot grid texture, drifting slowly */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "radial-gradient(circle, #ffffff 1px, transparent 1.5px)",
            backgroundSize: "28px 28px",
          }}
          animate={reduce ? undefined : { backgroundPosition: ["0px 0px", "28px 28px"] }}
          transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
        />
        {/* Soft teal glow */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-40 -right-40 h-[480px] w-[480px] rounded-full bg-[var(--teal)]/30 blur-3xl"
          animate={reduce ? undefined : { scale: [1, 1.08, 1], opacity: [0.5, 0.7, 0.5] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        />

        <motion.div
          className="relative gx-display flex items-center gap-3 text-xl font-semibold"
          initial={reduce ? false : { opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        >
          <span className="relative flex h-2.5 w-2.5">
            {!reduce && (
              <motion.span
                className="absolute inset-0 rounded-full bg-[var(--amber)]"
                animate={{ scale: [1, 2.4], opacity: [0.6, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
              />
            )}
            <span className="relative h-2.5 w-2.5 rounded-full bg-[var(--amber)]" />
          </span>
          SOZO CRM
        </motion.div>

        <div className="relative max-w-lg">
          <h1 className="gx-display text-5xl font-medium leading-[1.08] xl:text-6xl">
            {headline.map((word, index) => (
              <motion.span
                key={`${word}-${index}`}
                className="mr-[0.28em] inline-block"
                initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.6, delay: 0.15 + index * 0.06, ease: "easeOut" }}
              >
                {word}
              </motion.span>
            ))}
          </h1>
          <motion.p
            className="mt-6 text-lg leading-8 text-white/75"
            initial={reduce ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.7, ease: "easeOut" }}
          >
            A shared workspace for overseas education consultancies, from first enquiry through visa and enrolment.
          </motion.p>

          <div className="mt-12">
            <PipelinePreview />
          </div>
        </div>

        <motion.div
          className="relative flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/60"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 1.1 }}
        >
          <span>© {new Date().getFullYear()} SOZO CRM</span>
          <Link to="/privacy-policy" className="inline-flex min-h-11 items-center hover:text-white">Privacy Policy</Link>
          <Link to="/terms-of-service" className="inline-flex min-h-11 items-center hover:text-white">Terms of Service</Link>
        </motion.div>
      </aside>

      {/* Right panel: sign in */}
      <main className="relative flex items-center justify-center overflow-hidden bg-[var(--paper)] px-4 py-12 sm:px-8 lg:bg-white">
        {/* Mobile-only ambient glow */}
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--teal)]/10 blur-3xl lg:hidden" />

        <motion.div
          className="relative w-full max-w-md"
          variants={containerVariants}
          initial={reduce ? false : "hidden"}
          animate="show"
        >
          <motion.div variants={itemVariants} className="mb-10 lg:hidden">
            <a href="/" className="gx-display inline-flex items-center gap-2 text-xl font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--amber)]" aria-hidden="true" />
              SOZO CRM
            </a>
          </motion.div>

          <motion.div variants={itemVariants} className="mb-10">
            <h2 className="gx-display text-4xl font-medium">Welcome back</h2>
            <p className="mt-2 text-[var(--ink-soft)]">Sign in to continue to your workspace.</p>
          </motion.div>

          <form onSubmit={handleLogin} className="space-y-6" noValidate>
            <AnimatePresence>
              {error && (
                <motion.div
                  key="login-error"
                  role="alert"
                  initial={reduce ? false : { opacity: 0, y: -8 }}
                  animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, x: [0, -7, 7, -5, 5, 0] }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.45 }}
                  className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4"
                >
                  <p className="text-sm font-medium leading-6 text-rose-800">{error}</p>
                  {alreadyLoggedIn && (
                    <motion.button
                      type="button"
                      onClick={handleForceLogout}
                      disabled={forceLoggingOut}
                      whileHover={reduce ? undefined : { y: -1 }}
                      whileTap={reduce ? undefined : { scale: 0.98 }}
                      className="inline-flex min-h-11 items-center gap-2 self-start rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {forceLoggingOut ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                      )}
                      {forceLoggingOut ? "Logging out…" : "Log out from all devices"}
                    </motion.button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div variants={itemVariants} className="space-y-2">
              <label htmlFor="gxId" className="block text-sm font-semibold text-[var(--ink)]">
                GX ID or email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="gxId"
                  name="gxId"
                  type="text"
                  required
                  autoComplete="username"
                  value={gxId}
                  onChange={(e) => setGxId(e.target.value)}
                  className={`${fieldClass} pl-12`}
                  placeholder="e.g. GXCO123456 or you@company.com"
                />
              </div>
            </motion.div>

            <motion.div variants={itemVariants} className="space-y-2">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="password" className="block text-sm font-semibold text-[var(--ink)]">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--teal)] underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${fieldClass} pl-12 pr-14`}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[var(--ink)]"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={showPassword ? "hide" : "show"}
                      initial={reduce ? false : { opacity: 0, rotate: -25, scale: 0.6 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1 }}
                      exit={{ opacity: 0, rotate: 25, scale: 0.6 }}
                      transition={{ duration: 0.18 }}
                      className="flex"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                    </motion.span>
                  </AnimatePresence>
                </button>
              </div>
            </motion.div>

            <motion.div variants={itemVariants}>
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={reduce ? undefined : { y: -1 }}
                whileTap={reduce ? undefined : { scale: 0.985 }}
                className="group relative inline-flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--teal)] px-4 font-semibold text-white shadow-[0_8px_20px_-8px_rgba(15,118,110,0.6)] transition hover:bg-[#0B5C56] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {!reduce && !loading && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/20 transition-transform duration-700 ease-out group-hover:translate-x-[400%]"
                  />
                )}
                <AnimatePresence mode="wait" initial={false}>
                  {loading ? (
                    <motion.span
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="inline-flex items-center gap-2"
                    >
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      Signing in…
                    </motion.span>
                  ) : (
                    <motion.span
                      key="idle"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="inline-flex items-center gap-2"
                    >
                      Sign in
                      <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.div>
          </form>
        </motion.div>
      </main>
    </div>
  );
}
