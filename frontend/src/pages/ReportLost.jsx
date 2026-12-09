import { useNavigate } from "react-router-dom";
import ReportForm from "../components/ReportForm";

export default function ReportLost() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6"><span className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">Lost item</span><h2 className="mt-2 text-2xl font-bold text-slate-100">Tell us what you lost</h2><p className="mt-2 text-sm text-slate-400">Add clear details to help the campus community identify your report.</p></div>
      <ReportForm reportType="lost" onSuccess={() => navigate("/browse")} />
    </div>
  );
}
