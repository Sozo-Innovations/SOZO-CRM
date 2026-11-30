import { Outlet, Navigate, useLocation, useParams } from "react-router";
import { Sidebar } from "../navigation/Sidebar";
import { TopNavbar } from "../navigation/TopNavbar";
import { MobileSidebar } from "../navigation/MobileSidebar";
import { VisaAgentSidebar } from "../navigation/VisaAgentSidebar";
import { useState, useEffect } from "react";
import { ScrollReveal } from "../ui/ScrollReveal";
import { useHeartbeat } from "../../../app/utils/heartbeat";

export function DashboardLayout() {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("userRole");
  const location = useLocation();
  const { slug } = useParams();
  const workspaceLogin = slug ? `/login?workspaceSlug=${encodeURIComponent(slug)}` : "/login";
  
  // Use centralized heartbeat hook
  useHeartbeat();

  const isStaff = role === "ADMIN" || role === "AGENT_MANAGER" || role === "AGENT" || role === "COUNSELLOR" || role === "TELECALLER" || role === "VISA_AGENT";
  const isVisaAgent = role === "VISA_AGENT";
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  if (!token) {
    return <Navigate to={workspaceLogin} replace />;
  }

  if (role === "SUPER_ADMIN") {
    return <Navigate to="/platform-owner" replace />;
  }

  if (!['ADMIN', 'COUNSELLOR', 'TELECALLER'].includes(role || '')) {
    return <Navigate to={workspaceLogin} replace />;
  }

  // Redirect non-staff roles to their specific portals
  if (role === "STUDENT") return <Navigate to="/student" replace />;
  if (role === "ALUMNI") return <Navigate to="/alumni" replace />;
  if (role === "ALUMNI_MANAGER") return <Navigate to="/alumni-manager" replace />;

  return (
    <div className="flex h-screen bg-[#F8FAFC] overflow-hidden">
      {/* Sidebar for Desktop */}
      {isStaff && (
        <div className="hidden lg:block">
          {isVisaAgent ? <VisaAgentSidebar /> : <Sidebar />}
        </div>
      )}

      {/* Mobile Sidebar Overlay */}
      {isStaff && (
        <MobileSidebar 
          isOpen={isMobileSidebarOpen} 
          onClose={() => setIsMobileSidebarOpen(false)} 
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden">
        <TopNavbar onMenuClick={() => setIsMobileSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <ScrollReveal key={location.pathname} className={`${isStaff ? "px-6 py-8" : "max-w-[1600px] mx-auto"}`}>
            <Outlet />
          </ScrollReveal>
        </main>
      </div>
    </div>
  );
}
