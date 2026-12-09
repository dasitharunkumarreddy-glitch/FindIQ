import { useNavigate } from "react-router-dom";
import ReportForm from "../components/ReportForm";

export default function ReportFound() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6"><span className="text-xs font-bold uppercase tracking-[0.18em] text-teal-300">Found item</span><h2 className="mt-2 text-2xl font-bold text-slate-100">Tell us what you found</h2><p className="mt-2 text-sm text-slate-400">Share non-sensitive details so the rightful owner can recognize the item.</p></div>
      <ReportForm reportType="found" onSuccess={() => navigate("/browse")} />
    </div>
  );
}
