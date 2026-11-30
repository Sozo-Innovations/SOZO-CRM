import { useEffect, useState, type ReactNode } from "react";
import { Link, Outlet, useLocation, useNavigate, useParams } from "react-router";
import { motion, useReducedMotion } from "motion/react";
import { AlertTriangle, ArrowRight, Building2, RefreshCw, Search } from "lucide-react";
import { workspaceApi } from "../../lib/api";

type Workspace = { name: string; slug: string; plan?: string | null };
type Status = "loading" | "ready" | "missing" | "error";

const workspaceStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  .gx-workspace {
    --ink: #14213D;
    --ink-soft: #4B5566;
    --paper: #F7F4EE;
    --line: #E4DED3;
    --teal: #0F766E;
    --teal-tint: #E3F1EE;
    font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
  }
  .gx-workspace .gx-display {
    font-family: 'Fraunces', Georgia, serif;
    letter-spacing: -0.02em;
  }
  .gx-workspace :focus-visible {
    outline: 3px solid var(--teal);
    outline-offset: 3px;
    border-radius: 12px;
  }
`;

const containerVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" as const } },
};

function initialsOf(name: string) {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  return letters || "SC";
}

/** Drifting dot grid for the page background. Static when reduced motion is requested. */
function DotGrid() {
  const reduce = useReducedMotion();
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-60"
      style={{
        backgroundImage: "radial-gradient(circle, rgba(20,33,61,0.12) 1px, transparent 1.5px)",
        backgroundSize: "28px 28px",
      }}
      animate={reduce ? undefined : { backgroundPosition: ["0px 0px", "28px 28px"] }}
      transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
    />
  );
}

/** The white card used by every state, with the shared entrance animation. */
function Card({ children, label }: { children: ReactNode; label: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      aria-label={label}
      variants={containerVariants}
      initial={reduce ? false : "hidden"}
      animate="show"
      className="relative rounded-3xl border border-[var(--line)] bg-white p-8 shadow-[0_30px_80px_-40px_rgba(20,33,61,0.35)] sm:p-10"
    >
      {children}
    </motion.section>
  );
}

function LoadingCard() {
  return (
    <Card label="Loading workspace">
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading workspace…</span>
        <div className="h-16 w-16 animate-pulse rounded-2xl bg-[var(--paper)]" />
        <div className="mt-8 h-3 w-24 animate-pulse rounded-full bg-[var(--paper)]" />
        <div className="mt-4 h-9 w-3/4 animate-pulse rounded-lg bg-[var(--paper)]" />
        <div className="mt-5 h-4 w-full animate-pulse rounded bg-[var(--paper)]" />
        <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-[var(--paper)]" />
        <div className="mt-10 h-14 w-full animate-pulse rounded-xl bg-[var(--paper)]" />
      </div>
    </Card>
  );
}

function ReadyCard({ workspace }: { workspace: Workspace }) {
  const reduce = useReducedMotion();
  return (
    <Card label={`${workspace.name} workspace`}>
      <motion.span
        variants={itemVariants}
        initial={reduce ? false : { opacity: 0, scale: 0.6, rotate: -8 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 18 }}
        className="gx-display flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--ink)] text-2xl font-medium text-white"
        aria-hidden="true"
      >
        {initialsOf(workspace.name)}
      </motion.span>

      <motion.p variants={itemVariants} className="mt-8 text-sm font-semibold text-[var(--teal)]">
        SOZO CRM workspace
      </motion.p>

      <motion.h1 variants={itemVariants} className="gx-display mt-2 text-4xl font-medium leading-tight">
        {workspace.name}
      </motion.h1>

      {workspace.plan && (
        <motion.div variants={itemVariants} className="mt-4">
          <span className="inline-flex rounded-full bg-[var(--teal-tint)] px-3 py-1 text-xs font-semibold capitalize text-[var(--teal)]">
            {workspace.plan.toLowerCase()} plan
          </span>
        </motion.div>
      )}

      <motion.p variants={itemVariants} className="mt-5 leading-7 text-[var(--ink-soft)]">
        Sign in with an account that belongs to this consultancy. Your administrator can share access if you need it.
      </motion.p>

      <motion.div variants={itemVariants} className="mt-8 flex items-center gap-3 rounded-xl bg-[var(--paper)] px-4 py-3 text-sm">
        <Building2 className="h-4 w-4 shrink-0 text-[var(--ink-soft)]" aria-hidden="true" />
        <span className="text-[var(--ink-soft)]">Workspace address</span>
        <code className="ml-auto truncate font-mono text-xs font-semibold text-[var(--ink)]">{workspace.slug}</code>
      </motion.div>

      <motion.div variants={itemVariants} className="mt-8">
        <Link
          to={`/login?workspaceSlug=${encodeURIComponent(workspace.slug)}`}
          className="group relative flex min-h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[var(--ink)] px-5 font-semibold text-white transition hover:bg-[#0B1730]"
        >
          {!reduce && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/15 transition-transform duration-700 ease-out group-hover:translate-x-[400%]"
            />
          )}
          Continue to sign in
          <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
        </Link>
      </motion.div>

      <motion.div variants={itemVariants} className="mt-6 text-center">
        <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--ink-soft)] underline-offset-4 hover:text-[var(--teal)] hover:underline">
          Visit the main site
        </Link>
      </motion.div>
    </Card>
  );
}

function MissingCard() {
  return (
    <Card label="Workspace not found">
      <motion.span variants={itemVariants} className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--paper)] text-[var(--ink-soft)]">
        <Search className="h-6 w-6" aria-hidden="true" />
      </motion.span>

      <motion.h1 variants={itemVariants} className="gx-display mt-8 text-3xl font-medium leading-tight">
        We couldn't find that workspace
      </motion.h1>

      <motion.p variants={itemVariants} className="mt-4 leading-7 text-[var(--ink-soft)]">
        The address may be mistyped, or the workspace may have moved. Check the link from your administrator, or head to the main site.
      </motion.p>

      <motion.div variants={itemVariants} className="mt-8">
        <Link
          to="/"
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-5 font-semibold text-white transition hover:bg-[#0B1730]"
        >
          Go to SOZO CRM
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </motion.div>
    </Card>
  );
}

function ErrorCard({ onRetry }: { onRetry: () => void }) {
  return (
    <Card label="Could not load workspace">
      <motion.div variants={itemVariants} role="alert">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>

        <h1 className="gx-display mt-8 text-3xl font-medium leading-tight">We couldn't load this workspace</h1>

        <p className="mt-4 leading-7 text-[var(--ink-soft)]">
          Your connection may have dropped, or something went wrong on our side. Try again in a moment.
        </p>
      </motion.div>

      <motion.div variants={itemVariants} className="mt-8 space-y-3">
        <button
          type="button"
          onClick={onRetry}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-5 font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#0B5C56]"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
        <Link to="/" className="flex min-h-11 items-center justify-center text-sm font-semibold text-[var(--ink-soft)] underline-offset-4 hover:text-[var(--teal)] hover:underline">
          Visit the main site
        </Link>
      </motion.div>
    </Card>
  );
}

export function WorkspacePage() {
  const { slug = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>("loading");
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (status === "ready" && workspace?.slug === slug) return;
    let active = true;
    setStatus("loading");
    const loadWorkspace = async () => {
      try {
        const result: any = await workspaceApi.getPublicConfig(slug);
        if (!active) return;
        const data: Workspace | null = result?.data || null;
        if (data) {
          if (localStorage.getItem("token")) {
            try {
              await workspaceApi.verifyMembership(slug);
            } catch (membershipError: any) {
              if (!active) return;
              if (membershipError?.status === 401) {
                localStorage.removeItem("token");
                navigate(`/login?workspaceSlug=${encodeURIComponent(slug)}`, { replace: true });
                return;
              }
              if (membershipError?.code === "WORKSPACE_MEMBERSHIP_REQUIRED") {
                const accountSlug = localStorage.getItem("workspaceSlug");
                if (accountSlug && accountSlug !== slug) {
                  navigate(`/workspace/${encodeURIComponent(accountSlug)}/dashboard`, { replace: true });
                  return;
                }
              }
              setStatus("error");
              return;
            }
          }
          setWorkspace(data);
          setStatus("ready");
        } else {
          setWorkspace(null);
          setStatus("missing");
        }
      } catch {
        if (!active) return;
        setWorkspace(null);
        setStatus("error");
      }
    };
    void loadWorkspace();
    return () => {
      active = false;
    };
  }, [slug, attempt, location.pathname, navigate, status, workspace]);

  // Show the workspace name in the browser tab while it is on screen.
  useEffect(() => {
    if (status !== "ready" || !workspace) return;
    const previousTitle = document.title;
    document.title = `${workspace.name} · SOZO CRM`;
    return () => {
      document.title = previousTitle;
    };
  }, [status, workspace]);

  const isCrmRoute = location.pathname.replace(/\/$/, "") !== `/workspace/${slug}`;
  if (status === "ready" && isCrmRoute) return <Outlet />;

  return (
    <div className="gx-workspace relative grid min-h-screen place-items-center overflow-hidden bg-[var(--paper)] px-5 py-12 text-[var(--ink)] antialiased">
      <style>{workspaceStyles}</style>
      <DotGrid />

      <main className="relative w-full max-w-lg">
        {status === "loading" && <LoadingCard />}
        {status === "ready" && workspace && <ReadyCard workspace={workspace} />}
        {status === "missing" && <MissingCard />}
        {status === "error" && <ErrorCard onRetry={() => setAttempt((count) => count + 1)} />}
      </main>
    </div>
  );
}
