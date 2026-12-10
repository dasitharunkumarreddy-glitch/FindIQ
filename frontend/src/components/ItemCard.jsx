import { useEffect, useState } from "react";
import { Laptop, CreditCard, Wallet, BookOpen, Watch, KeyRound, Backpack, Shirt, Package, MapPin, CalendarDays, Image as ImageIcon } from "lucide-react";
import { formatDateTime } from "../utils/formatDate";
import { getPrivateImage } from "../services/api";
import StatusBadge from "./StatusBadge";

const categoryIcons = {
  Electronics: Laptop, "ID Cards": CreditCard, Wallets: Wallet, Books: BookOpen,
  Accessories: Watch, Keys: KeyRound, Bags: Backpack, Clothing: Shirt, Other: Package,
};

function PrivateImage({ url, alt }) {
  const [source, setSource] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    getPrivateImage(url)
      .then((blob) => {
        const nextObjectUrl = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(nextObjectUrl);
          return;
        }
        objectUrl = nextObjectUrl;
        setSource(objectUrl);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);
  if (source) return <img src={source} alt={alt} className="h-full w-full object-cover" />;
  return (
    <div className="flex flex-col items-center gap-2 text-slate-500">
      <ImageIcon className="h-8 w-8" />
      <span className="text-xs font-semibold">{failed ? "Private image unavailable" : "Loading private image..."}</span>
    </div>
  );
}

export default function ItemCard({ item, onView }) {
  const Icon = categoryIcons[item.category] || Package;
  const lost = item.reportType === "lost";
  const imageUrl = item.imageUrl || item.privateImageUrl;
  return (
    <article className="group flex min-h-72 flex-col overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-800/70 transition hover:-translate-y-0.5 hover:border-slate-600 hover:shadow-xl hover:shadow-slate-950/20">
      <div className="relative flex h-32 items-center justify-center border-b border-slate-700/60 bg-slate-900/50">
        {imageUrl ? (
          item.privateImageUrl && !item.imageUrl
            ? <PrivateImage url={item.privateImageUrl} alt={item.itemName} />
            : <img src={imageUrl} alt={item.itemName} className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />
        ) : item.hasImage ? (
          <div className="flex flex-col items-center gap-2 text-slate-500"><ImageIcon className="h-8 w-8" /><span className="text-xs font-semibold">Image available privately</span></div>
        ) : (
          <Icon className="h-11 w-11 text-slate-500 transition group-hover:text-indigo-300" />
        )}
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold ${lost ? "bg-amber-400/15 text-amber-300" : "bg-teal-400/15 text-teal-300"}`}>
          {lost ? "Lost" : "Found"}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{item.category}</p>
            <h3 className="mt-1 truncate text-lg font-bold text-slate-100">{item.itemName}</h3>
          </div>
          <StatusBadge status={item.status} />
        </div>
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-400">{item.description}</p>
        {(item.color || item.brand) && <p className="mt-3 text-xs text-slate-500">{[item.color, item.brand].filter(Boolean).join(" • ")}</p>}
        <div className="mt-auto space-y-2 pt-4 text-xs text-slate-400">
          <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-500" /><span className="truncate">{item.location}</span></p>
          <p className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-slate-500" />{formatDateTime(item.eventDate)}</p>
        </div>
        <button onClick={() => onView(item)} className="mt-4 w-full rounded-lg border border-slate-700 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-400/10 hover:text-indigo-200">View Details</button>
      </div>
    </article>
  );
}
