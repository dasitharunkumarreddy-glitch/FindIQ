import { useEffect, useState } from "react";
import { getAdminStats } from "../services/api";
import StatCard from "../components/StatCard";
import ErrorState from "../components/ErrorState";

export default function Admin() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { let active=true; getAdminStats().then(d=>active&&setStats(d.stats)).catch(e=>active&&setError(e.message)); return()=>{active=false}; }, []);
  if (error) return <ErrorState message={error} />;
  if (!stats) return <div className="h-32 animate-pulse rounded-2xl bg-slate-800/60" />;
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[
    ["Total reports", stats.totalReports],
    ["Open lost", stats.openLost],
    ["Open found", stats.openFound],
    ["Potential matches", stats.potentialMatches],
    ["Pending claims", stats.pendingClaims],
    ["Recovered", stats.recovered],
    ["Failed AI jobs", stats.failedJobs],
  ].map(([label, value]) => <StatCard key={label} label={label} value={value} />)}</div>;
}
