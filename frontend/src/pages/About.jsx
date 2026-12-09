import { Compass, Search, ShieldCheck, MessageCircle } from "lucide-react";

export default function About() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-3xl border border-slate-700/70 bg-slate-800/70 p-7 md:p-9">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500 text-white"><Compass className="h-6 w-6" /></div>
        <h2 className="mt-5 text-3xl font-bold text-slate-50">FindIQ</h2>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-400">The AI-Powered Lost & Found Detective helps educational institutions and public spaces connect lost reports with found submissions.</p>
      </section>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          [Search, "Discover", "Browse real lost and found reports."],
          [ShieldCheck, "Human-reviewed ownership", "Private evidence supports questions; an authorized finder or administrator decides claims."],
          [MessageCircle, "Community recovery", "Clear reporting helps belongings reach owners."],
        ].map(([Icon, title, text]) => <div key={title} className="rounded-2xl border border-slate-700/70 bg-slate-800/40 p-5"><Icon className="h-5 w-5 text-indigo-300" /><h3 className="mt-4 font-bold text-slate-200">{title}</h3><p className="mt-2 text-sm leading-relaxed text-slate-500">{text}</p></div>)}
      </div>
    </div>
  );
}
