import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

interface ProtectedRouteProps {
  children: ReactNode;
  requireOrganizer?: boolean;
}

export default function ProtectedRoute({ children, requireOrganizer }: ProtectedRouteProps) {
  const { user, isOrganizer, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-arena-700 border-t-neon-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (requireOrganizer && !isOrganizer) {
    return (
      <div className="container-page section-padding py-20 text-center">
        <h1 className="text-2xl font-bold text-white mb-3">Access Denied</h1>
        <p className="text-gray-400 mb-6">You need organizer privileges to access this page.</p>
        <a href="/dashboard" className="btn-primary">Go to Dashboard</a>
      </div>
    );
  }

  return <>{children}</>;
}
