import { Navigate, useLocation } from 'react-router';

export function WorkspacePathRedirect() {
  const location = useLocation();
  const workspaceSlug = localStorage.getItem('workspaceSlug');
  if (!workspaceSlug) return <Navigate to="/login" replace />;

  return (
    <Navigate
      to={`/workspace/${encodeURIComponent(workspaceSlug)}${location.pathname}${location.search}${location.hash}`}
      replace
    />
  );
}
