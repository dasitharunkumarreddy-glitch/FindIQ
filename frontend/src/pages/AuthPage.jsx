import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { LoaderCircle, LogIn, UserPlus } from "lucide-react";
import { authLogin, authRegister } from "../services/api";
import { useAuth } from "../context/useAuth";

export default function AuthPage({ mode = "login" }) {
  const { user, setUser } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "", demoCode: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";
  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = isRegister ? await authRegister(form) : await authLogin(form);
      setUser(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-800/70 p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500">{isRegister ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}</div>
          <div><h1 className="text-xl font-bold">{isRegister ? "Create your account" : "Welcome back"}</h1><p className="text-sm text-slate-400">Secure access to FindIQ</p></div>
        </div>
        {error && <div className="mb-4 rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-300">{error}</div>}
        {isRegister && <label className="mb-4 block text-sm text-slate-300">Full name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" /></label>}
        {isRegister && <label className="mb-4 block text-sm text-slate-300">Hackathon demo access code<input required={import.meta.env.PROD} autoComplete="off" value={form.demoCode} onChange={(e) => setForm({ ...form, demoCode: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" /></label>}
        <label className="mb-4 block text-sm text-slate-300">Email<input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" /></label>
        <label className="block text-sm text-slate-300">Password<input required type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" /></label>
        <button disabled={loading} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-3 text-sm font-bold hover:bg-indigo-400 disabled:opacity-60">{loading && <LoaderCircle className="h-4 w-4 animate-spin" />}{isRegister ? "Create account" : "Sign in"}</button>
        <p className="mt-5 text-center text-sm text-slate-400">{isRegister ? "Already have an account?" : "New to FindIQ?"} <a href={isRegister ? "/login" : "/register"} className="font-semibold text-indigo-300">{isRegister ? "Sign in" : "Create account"}</a></p>
      </form>
    </div>
  );
}
