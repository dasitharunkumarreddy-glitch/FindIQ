import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Archive, CirclePlus, CircleCheck, Search, PackageCheck, Sparkles, ShieldCheck, Handshake } from "lucide-react";
import { getItems } from "../services/api";
import StatCard from "../components/StatCard";
import ItemCard from "../components/ItemCard";
import { LoadingState } from "../components/LoadingState";
import ErrorState from "../components/ErrorState";

export default function Dashboard() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = () => {
    setLoading(true);
    setError("");
    getItems()
      .then((data) => setItems(data.items || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    getItems()
      .then((data) => active && setItems(data.items || []))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);
  const lost = items.filter((item) => item.reportType === "lost").length;
  const found = items.filter((item) => item.reportType === "found").length;
  const recovered = items.filter((item) => item.status === "recovered").length;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-indigo-400/10 bg-slate-800/70 px-6 py-8 md:px-9 md:py-10">
        <div className="absolute right-0 top-0 h-full w-1/2 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,.16),transparent_55%)]" />
        <div className="relative max-w-2xl">
          <span className="inline-flex rounded-full border border-indigo-400/20 bg-indigo-400/10 px-3 py-1 text-xs font-bold text-indigo-300">FindIQ campus network</span>
          <h2 className="mt-5 text-3xl font-bold tracking-tight text-slate-50 md:text-4xl">Lost something? Let&apos;s find it.</h2>
          <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-400">An intelligent platform that reconnects people with their lost belongings.</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Link to="/report/lost" className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-400"><CirclePlus className="h-4 w-4" />Report Lost Item</Link>
            <Link to="/report/found" className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-400/30 bg-teal-400/10 px-5 py-3 text-sm font-bold text-teal-200 hover:bg-teal-400/15"><CircleCheck className="h-4 w-4" />Report Found Item</Link>
          </div>
        </div>
      </section>

      {error ? <ErrorState message={error} onRetry={load} /> : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total reports" value={loading ? "—" : items.length} icon={Archive} accent="indigo" />
            <StatCard label="Lost items" value={loading ? "—" : lost} icon={CirclePlus} accent="amber" />
            <StatCard label="Found items" value={loading ? "—" : found} icon={CircleCheck} accent="teal" />
            <StatCard label="Recovered" value={loading ? "—" : recovered} icon={PackageCheck} accent="emerald" />
          </section>

          <section>
            <div className="mb-4 flex items-end justify-between">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Latest activity</p><h2 className="mt-1 text-xl font-bold text-slate-100">Recent reports</h2></div>
              <Link to="/browse" className="text-sm font-semibold text-indigo-300 hover:text-indigo-200">Browse all →</Link>
            </div>
            {loading ? <LoadingState rows={3} /> : items.length === 0 ? (
              <div className="rounded-2xl border border-slate-700/60 bg-slate-800/40 px-6 py-12 text-center text-sm text-slate-400">No reports yet. Start by reporting an item.</div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.slice(0, 6).map((item) => <ItemCard key={item._id} item={item} onView={(selected) => window.location.assign(`/browse?item=${selected._id}`)} />)}
              </div>
            )}
          </section>
        </>
      )}

      <section className="rounded-2xl border border-slate-700/70 bg-slate-800/40 p-5 md:p-7">
        <div className="mb-6"><p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">How FindIQ works</p><p className="mt-2 text-sm text-slate-400">Potential matches are ranked from report evidence; an authorized person reviews every ownership claim.</p></div>
        <div className="grid gap-4 md:grid-cols-4">
          {[
            [Search, "1", "Report an item", "Submit lost or found details."],
            [Sparkles, "2", "AI identifies matches", "Compare consented text and images with structured evidence."],
            [ShieldCheck, "3", "Verify ownership", "Answer private questions for authorized human review."],
            [Handshake, "4", "Recover belongings", "Complete an approved, single-use handover."],
          ].map(([Icon, number, title, text]) => (
            <div key={number} className="rounded-xl border border-slate-700/60 bg-slate-900/30 p-4">
              <div className="flex items-center justify-between"><Icon className="h-5 w-5 text-indigo-300" /><span className="text-xs font-bold text-slate-600">{number}</span></div>
              <h3 className="mt-4 text-sm font-bold text-slate-200">{title}</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
