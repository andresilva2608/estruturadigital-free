import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: ('superadmin' | 'admin' | 'student')[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useAuth();
  const location = useLocation();

  const hasStoredSession =
    typeof window !== "undefined" && !!localStorage.getItem("authToken") && !!localStorage.getItem("user");

  if (isLoading || (!isAuthenticated && hasStoredSession)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Redirect to appropriate login based on requested route
    const loginPath = location.pathname.startsWith('/admin')
      ? '/admin/login'
      : '/student/login';
    
    return <Navigate to={loginPath} state={{ from: location }} replace />;
  }

  if (user && !allowedRoles.includes(user.role)) {
    // Redirect to user's appropriate area if they don't have access
    const homePath = user.role === 'admin'
      ? '/admin'
      : '/student';
    
    return <Navigate to={homePath} replace />;
  }

  return <>{children}</>;
}
