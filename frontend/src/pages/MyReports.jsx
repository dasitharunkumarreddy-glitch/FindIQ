import { useEffect, useState } from "react";
import { getMyItems } from "../services/api";
import ItemCard from "../components/ItemCard";
import { LoadingState } from "../components/LoadingState";
import EmptyState from "../components/EmptyState";
import ErrorState from "../components/ErrorState";

export default function MyReports() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = () => {
    setLoading(true);
    getMyItems().then((data) => setItems(data.items || [])).catch((err) => setError(err.message)).finally(() => setLoading(false));
  };
  useEffect(() => { let active=true; getMyItems().then(d=>active&&setItems(d.items||[])).catch(e=>active&&setError(e.message)).finally(()=>active&&setLoading(false)); return()=>{active=false}; }, []);
  return <div>{error ? <ErrorState message={error} onRetry={load} /> : loading ? <LoadingState /> : items.length === 0 ? <EmptyState title="No reports yet" description="Submit a lost or found report to begin." /> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map((item) => <ItemCard key={item._id} item={item} onView={(selected) => { window.location.assign(`/browse?item=${selected._id}`); }} />)}</div>}</div>;
}
