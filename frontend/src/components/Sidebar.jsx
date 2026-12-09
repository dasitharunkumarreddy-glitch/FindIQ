import { NavLink } from "react-router-dom";
import { LayoutDashboard, Search, CirclePlus, CircleCheck, Sparkles, Bell, Info, X, Compass, PackageCheck } from "lucide-react";

const nav = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/browse", label: "Browse Items", icon: Search },
  { to: "/my-reports", label: "My Reports", icon: PackageCheck },
  { to: "/report/lost", label: "Report Lost Item", icon: CirclePlus },
  { to: "/report/found", label: "Report Found Item", icon: CircleCheck },
  { to: "/matches", label: "AI Matches", icon: Sparkles },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/about", label: "About FindIQ", icon: Info },
];

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {open && <button className="fixed inset-0 z-40 bg-slate-950/70 md:hidden" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-800 bg-[#0B1120] transition-transform md:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-20 items-center justify-between px-6">
          <NavLink to="/" onClick={onClose} className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/20"><Compass className="h-5 w-5" /></span>
            <div>
              <p className="text-lg font-bold text-slate-50">FindIQ</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Lost & Found</p>
            </div>
          </NavLink>
          <button className="rounded-lg p-2 text-slate-400 md:hidden" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" /></button>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main navigation">
          {nav.map(({ to, label, icon: Icon, soon }) => (
            <NavLink key={to} to={to} onClick={onClose} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-indigo-500/15 text-indigo-300" : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-100"}`}>
              <Icon className="h-4.5 w-4.5" />
              <span className="flex-1">{label}</span>
              {soon && <span className="rounded-md border border-slate-700 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">Soon</span>}
            </NavLink>
          ))}
        </nav>
        <div className="m-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs font-semibold text-slate-300">Campus recovery network</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">Helping belongings find their way home.</p>
        </div>
      </aside>
    </>
  );
}
