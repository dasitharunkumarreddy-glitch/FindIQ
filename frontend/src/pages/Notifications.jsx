import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { getNotifications, markNotificationRead, markAllNotificationsRead } from "../services/api";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = () => {
    setLoading(true);
    setError("");
    getNotifications().then((data) => setNotifications(data.notifications || [])).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { let active=true; getNotifications().then(d=>active&&setNotifications(d.notifications||[])).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false)); return()=>{active=false}; }, []);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex items-center justify-between"><div><h2 className="text-xl font-bold">Notifications</h2><p className="mt-1 text-sm text-slate-400">Automatic match and recovery updates</p></div><button onClick={async()=>{try{await markAllNotificationsRead();load();}catch(err){setError(err.message);}}} className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"><CheckCheck className="h-4 w-4" />Mark all read</button></div>
      {error ? <ErrorState message={error} onRetry={load} /> : loading ? <div className="h-32 animate-pulse rounded-2xl bg-slate-800/60" /> : notifications.length === 0 ? <EmptyState title="No notifications" description="Match and recovery updates will appear here." /> : (
        <div className="space-y-3">{notifications.map((notification) => <button key={notification._id} onClick={async()=>{try{await markNotificationRead(notification._id);load();}catch(err){setError(err.message);}}} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left ${notification.isRead ? "border-slate-800 bg-slate-900/30" : "border-indigo-400/20 bg-indigo-400/5"}`}><Bell className={`mt-0.5 h-4 w-4 ${notification.isRead ? "text-slate-600" : "text-indigo-300"}`} /><div><p className="text-sm font-bold text-slate-200">{notification.title}</p><p className="mt-1 text-xs leading-relaxed text-slate-400">{notification.message}</p></div></button>)}</div>
      )}
    </div>
  );
}
