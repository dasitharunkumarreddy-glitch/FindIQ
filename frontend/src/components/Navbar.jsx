import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, Wifi, WifiOff, Bell, LogOut, LogIn } from "lucide-react";
import { useAuth } from "../context/useAuth";
import { getUnreadCount } from "../services/api";

export default function Navbar({ title, connection, onMenu }) {
  const { user, logout } = useAuth();
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = () => getUnreadCount().then((data) => active && setUnread(data.count)).catch(() => {});
    load();
    const timer = setInterval(load, 15000);
    return () => { active = false; clearInterval(timer); };
  }, [user]);
  const signOut = async () => { await logout(); navigate("/login"); };
  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-800/80 bg-[#0B1120]/95 px-4 backdrop-blur md:px-8">
      <div className="flex items-center gap-3">
        <button onClick={onMenu} className="rounded-lg border border-slate-700 p-2 text-slate-300 md:hidden" aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
        <h1 className="text-lg font-semibold text-slate-100 md:text-xl">{title}</h1>
      </div>
      <div className={`flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold ${connection === "connected" ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-300" : "border-red-400/20 bg-red-400/10 text-red-300"}`}>
        {connection === "connected" ? <Wifi className="h-3.5 w-3.5 pulse-dot" /> : <WifiOff className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{connection === "connected" ? "Backend online" : "Backend offline"}</span>
      </div>
      {user ? (
        <div className="ml-3 flex items-center gap-2">
          <Link to="/notifications" className="relative rounded-lg border border-slate-700 p-2 text-slate-300"><Bell className="h-4 w-4" />{unread > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-500 px-1 text-[9px] text-white">{unread}</span>}</Link>
          <button onClick={signOut} className="hidden items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 sm:flex"><LogOut className="h-3.5 w-3.5" />Logout</button>
        </div>
      ) : (
        <Link to="/login" className="ml-3 inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"><LogIn className="h-3.5 w-3.5" /><span className="hidden sm:inline">Login</span></Link>
      )}
    </header>
  );
}
