import { PackageSearch } from "lucide-react";

export default function EmptyState({ title = "No reports found", description = "Try changing your filters or check back later." }) {
  return (
    <div className="rounded-2xl border border-slate-700/60 bg-slate-800/40 px-6 py-16 text-center">
      <PackageSearch className="mx-auto mb-4 h-10 w-10 text-slate-500" />
      <h3 className="font-semibold text-slate-100">{title}</h3>
      <p className="mt-2 text-sm text-slate-400">{description}</p>
    </div>
  );
}
