export default function StatCard({ label, value, icon: Icon, accent = "indigo" }) {
  const accents = {
    indigo: "border-indigo-400/20 bg-indigo-400/10 text-indigo-300",
    amber: "border-amber-400/20 bg-amber-400/10 text-amber-300",
    teal: "border-teal-400/20 bg-teal-400/10 text-teal-300",
    emerald: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  };
  return (
    <div className="rounded-2xl border border-slate-700/70 bg-slate-800/70 p-5 shadow-lg shadow-slate-950/10">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-400">{label}</p>
        {Icon && <div className={`rounded-xl border p-2.5 ${accents[accent]}`}><Icon className="h-5 w-5" /></div>}
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-slate-50">{value}</p>
    </div>
  );
}
