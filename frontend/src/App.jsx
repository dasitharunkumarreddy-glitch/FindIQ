
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import BrowseItems from "./pages/BrowseItems";
import ReportLost from "./pages/ReportLost";
import ReportFound from "./pages/ReportFound";
import Matches from "./pages/Matches";
import Notifications from "./pages/Notifications";
import About from "./pages/About";
import NotFound from "./pages/NotFound";
import AuthPage from "./pages/AuthPage";
import ProtectedRoute from "./components/ProtectedRoute";
import MyReports from "./pages/MyReports";
import Admin from "./pages/Admin";

function App() {
  return (
    <BrowserRouter>
      {import.meta.env.PROD && (
        <aside className="bg-amber-300 px-4 py-2 text-center text-sm font-semibold text-slate-950">
          FindIQ hackathon demo — synthetic data only. Do not upload personal, identifying, or sensitive information.
        </aside>
      )}
      <Routes>
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="browse" element={<BrowseItems />} />
          <Route path="my-reports" element={<ProtectedRoute><MyReports /></ProtectedRoute>} />
          <Route path="admin" element={<ProtectedRoute admin><Admin /></ProtectedRoute>} />
          <Route path="report/lost" element={<ProtectedRoute><ReportLost /></ProtectedRoute>} />
          <Route path="report/found" element={<ProtectedRoute><ReportFound /></ProtectedRoute>} />
          <Route path="matches" element={<ProtectedRoute><Matches /></ProtectedRoute>} />
          <Route path="notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
          <Route path="about" element={<About />} />
          <Route path="dashboard" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
