import { useEffect, useMemo, useState } from "react";
import { Search, SlidersHorizontal, X, MapPin, CalendarDays, RotateCcw } from "lucide-react";
import { getItems } from "../services/api";
import ItemCard from "../components/ItemCard";
import { LoadingState } from "../components/LoadingState";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";
import StatusBadge from "../components/StatusBadge";
import { formatDateTime } from "../utils/formatDate";

const categories = ["Electronics", "ID Cards", "Wallets", "Books", "Accessories", "Keys", "Bags", "Clothing", "Other"];

export default function BrowseItems() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState(null);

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
      .then((data) => {
        if (!active) return;
        const nextItems = data.items || [];
        setItems(nextItems);
        const id = new URLSearchParams(window.location.search).get("item");
        if (id) setSelected(nextItems.find((item) => item._id === id) || null);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const result = items.filter((item) => {
      if (tab !== "all" && item.reportType !== tab) return false;
      if (category && item.category !== category) return false;
      if (status && item.status !== status) return false;
      if (needle) {
        const haystack = [item.itemName, item.description, item.brand, item.location].join(" ").toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
    return [...result].sort((a, b) => {
      const difference = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sort === "oldest" ? difference : -difference;
    });
  }, [items, tab, search, category, status, sort]);

  const reset = () => { setTab("all"); setSearch(""); setCategory(""); setStatus(""); setSort("newest"); };

  return (
    <div>
      <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex rounded-xl border border-slate-700/70 bg-slate-800/60 p-1">
          {[["all", "All Items"], ["lost", "Lost Items"], ["found", "Found Items"]].map(([value, label]) => (
            <button key={value} onClick={() => setTab(value)} className={`rounded-lg px-3 py-2 text-xs font-bold transition sm:px-4 ${tab === value ? "bg-indigo-500 text-white shadow" : "text-slate-400 hover:text-slate-100"}`}>{label}</button>
          ))}
        </div>
        <div className="relative flex-1 xl:max-w-md">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, brand, location..." className="w-full rounded-xl border border-slate-700 bg-slate-800/70 py-3 pl-10 pr-4 text-sm text-slate-100 outline-none placeholder:text-slate-600 focus:border-indigo-400" />
        </div>
      </div>

      <div className="mb-5 grid gap-3 rounded-2xl border border-slate-700/70 bg-slate-800/40 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="relative"><SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" /><select value={category} onChange={(event) => setCategory(event.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-9 py-2.5 text-sm text-slate-300 outline-none"><option value="">All categories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
        <select value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-300 outline-none"><option value="">All statuses</option><option value="open">Open</option><option value="matched">Matched</option><option value="recovered">Recovered</option></select>
        <select value={sort} onChange={(event) => setSort(event.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-300 outline-none"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
        <button onClick={reset} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2.5 text-sm font-semibold text-slate-400 hover:text-slate-100"><RotateCcw className="h-4 w-4" />Reset</button>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : loading ? <LoadingState /> : (
        <>
          <p className="mb-4 text-sm text-slate-500"><span className="font-bold text-slate-300">{filtered.length}</span> {filtered.length === 1 ? "report" : "reports"} found</p>
          {filtered.length === 0 ? <EmptyState title="No reports match these filters" description="Reset the filters or try a broader search." /> : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3">
              {filtered.map((item) => <ItemCard key={item._id} item={item} onView={setSelected} />)}
            </div>
          )}
        </>
      )}

      {selected && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="item-details-title" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-slate-700 bg-slate-900 p-5 shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{selected.category} • {selected.reportType}</p><h2 id="item-details-title" className="mt-2 text-2xl font-bold text-slate-50">{selected.itemName}</h2></div>
              <button onClick={() => setSelected(null)} className="rounded-lg border border-slate-700 p-2 text-slate-400 hover:text-slate-100" aria-label="Close details"><X className="h-5 w-5" /></button>
            </div>
            {selected.imageUrl ? (
              <img src={selected.imageUrl} alt={selected.itemName} className="mt-5 max-h-72 w-full rounded-xl object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
            ) : selected.hasImage ? (
              <div className="mt-5 rounded-xl border border-slate-700 bg-slate-950/30 px-4 py-3 text-sm text-slate-400">Image available privately. It is not publicly displayed.</div>
            ) : null}
            <p className="mt-5 leading-relaxed text-slate-300">{selected.description}</p>
            <dl className="mt-6 grid gap-4 rounded-xl border border-slate-800 bg-slate-950/30 p-4 sm:grid-cols-2">
              <div><dt className="text-xs text-slate-500">Colour</dt><dd className="mt-1 text-sm text-slate-200">{selected.color || "Not specified"}</dd></div>
              <div><dt className="text-xs text-slate-500">Brand</dt><dd className="mt-1 text-sm text-slate-200">{selected.brand || "Not specified"}</dd></div>
              <div><dt className="text-xs text-slate-500">Location</dt><dd className="mt-1 flex items-center gap-2 text-sm text-slate-200"><MapPin className="h-3.5 w-3.5 text-slate-500" />{selected.location}</dd></div>
              <div><dt className="text-xs text-slate-500">Event date</dt><dd className="mt-1 flex items-center gap-2 text-sm text-slate-200"><CalendarDays className="h-3.5 w-3.5 text-slate-500" />{formatDateTime(selected.eventDate)}</dd></div>
              <div><dt className="text-xs text-slate-500">Submitted</dt><dd className="mt-1 text-sm text-slate-200">{formatDateTime(selected.createdAt)}</dd></div>
              <div><dt className="text-xs text-slate-500">Status</dt><dd className="mt-1"><StatusBadge status={selected.status} /></dd></div>
            </dl>
            {selected.hasImage && (
              <p className="mt-4 text-xs text-indigo-300">
                {selected.analysisStatus === "completed"
                  ? "AI analysis complete. Review potential matches in AI Matches."
                  : selected.analysisStatus === "failed"
                    ? "Gemini analysis is unavailable; structured matching is active and the job can be retried."
                    : selected.analysisStatus === "fallback"
                      ? "Cloud AI was not used; structured matching is active."
                      : "Image analysis is queued or processing."}
              </p>
            )}
            <button onClick={() => setSelected(null)} className="mt-6 w-full rounded-xl border border-slate-700 px-4 py-3 text-sm font-bold text-slate-200 hover:bg-slate-800">Close details</button>
          </div>
        </div>
      )}
    </div>
  );
}
