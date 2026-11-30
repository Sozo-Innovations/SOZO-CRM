import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { adminApi } from "../../lib/api";

export function GoogleOAuthCallbackPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const started = useRef(false);
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Connecting your Google email account…");

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const code = params.get("code");
    const state = params.get("state");
    const googleError = params.get("error");
    if (googleError) {
      setStatus("error");
      setMessage(googleError === "access_denied" ? "Google permission was cancelled. You can try again from Settings." : "Google could not complete the connection. Please try again.");
      return;
    }
    if (!code || !state) {
      setStatus("error");
      setMessage("The Google callback is missing its authorization details. Start again from Settings.");
      return;
    }
    if (localStorage.getItem("userRole") !== "ADMIN" || !localStorage.getItem("token")) {
      setStatus("error");
      setMessage("Sign in as the consultancy admin who started this connection, then try again.");
      return;
    }

    adminApi.workspaceIntegrations.finishGoogleOAuth(code, state).then((response: any) => {
      setStatus("success");
      setMessage(`Connected ${response.data?.email || "your Google email"}. Returning to Settings…`);
      const slug = response.data?.workspaceSlug;
      if (slug) window.setTimeout(() => navigate(`/workspace/${encodeURIComponent(slug)}/settings?tab=integrations`, { replace: true }), 900);
    }).catch((error: any) => {
      setStatus("error");
      setMessage(error?.message || "Could not connect Google email. Please start again from Settings.");
    });
  }, [navigate, params]);

  return (
    <main className="grid min-h-screen place-items-center bg-[#F7F4EE] p-6 text-[#14213D]">
      <section className="w-full max-w-lg rounded-3xl border border-[#E4DED3] bg-white p-8 text-center shadow-sm">
        {status === "loading" ? <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#0F766E]" /> : status === "success" ? <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" /> : <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />}
        <h1 className="mt-5 text-xl font-semibold">{status === "success" ? "Email connected" : status === "error" ? "Connection not completed" : "Connecting Google email"}</h1>
        <p role={status === "error" ? "alert" : "status"} className="mt-3 text-sm leading-6 text-[#4B5566]">{message}</p>
        {status === "error" && <Link to={localStorage.getItem("workspaceSlug") ? `/workspace/${encodeURIComponent(localStorage.getItem("workspaceSlug") || "")}/settings?tab=integrations` : "/login"} className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0F766E] px-5 text-sm font-semibold text-white">Return to Settings</Link>}
      </section>
    </main>
  );
}
