import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";
import { getHealth } from "../services/api";

const titles = {
  "/": "Dashboard",
  "/browse": "Browse Items",
  "/report/lost": "Report Lost Item",
  "/report/found": "Report Found Item",
  "/matches": "AI Matches",
  "/notifications": "Notifications",
  "/about": "About FindIQ",
  "/my-reports": "My Reports",
  "/admin": "Administration",
};

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [connection, setConnection] = useState("checking");
  const location = useLocation();

  useEffect(() => {
    let active = true;
    getHealth()
      .then(() => active && setConnection("connected"))
      .catch(() => active && setConnection("offline"));
    return () => { active = false; };
  }, [location.pathname]);

  const title = titles[location.pathname] || "FindIQ";
  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="md:pl-72">
        <Navbar title={title} connection={connection} onMenu={() => setMenuOpen(true)} />
        <main className="mx-auto max-w-[1440px] px-4 py-6 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
