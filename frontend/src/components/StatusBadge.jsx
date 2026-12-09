export default function StatusBadge({ status = "open" }) {
  const styles = {
    open: "bg-amber-400/10 text-amber-300 border-amber-400/20",
    matched: "bg-indigo-400/10 text-indigo-300 border-indigo-400/20",
    recovered: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${styles[status] || styles.open}`}>
      {status}
    </span>
  );
}
