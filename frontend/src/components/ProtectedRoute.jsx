import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export default function ProtectedRoute({ children, admin = false }) {
  const { user, firebaseUser, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="min-h-screen bg-[#0B1120]" />;
  if (!user) return <Navigate to={firebaseUser ? "/register" : "/login"} state={{ from: location.pathname }} replace />;
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}
