import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-20 text-center">
      <p className="text-7xl font-black text-slate-800">404</p>
      <h1 className="mt-4 text-2xl font-bold text-slate-100">Page not found</h1>
      <p className="mt-2 text-sm text-slate-500">This route does not exist in FindIQ.</p>
      <Link to="/" className="mt-6 inline-flex rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white hover:bg-indigo-400">Return to dashboard</Link>
    </div>
  );
}
