import { useEffect, useState } from "react";
import { Sparkles, LoaderCircle, Activity, Check, X } from "lucide-react";
import { getMatches, startVerification, submitVerification, getAIStatus, getAgentActivity, getReviewQueue, reviewVerification, confirmRecovery } from "../services/api";
import { LoadingState } from "../components/LoadingState";
import ErrorState from "../components/ErrorState";

export default function Matches() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [verification, setVerification] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [activities, setActivities] = useState([]);
  const [claims, setClaims] = useState([]);
  const [handover, setHandover] = useState(null);
  const load = () => {
    setLoading(true);
    setError("");
    Promise.all([getMatches(), getAgentActivity(), getReviewQueue()])
      .then(([data, activityData, queueData]) => {
        setMatches(data.matches || []);
        setActivities(activityData.activities || []);
        setClaims(queueData.claims || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    let active = true;
    Promise.all([getMatches(), getAgentActivity(), getReviewQueue(), getAIStatus()])
      .then(([data, activityData, queueData, ai]) => {
        if (!active) return;
        setMatches(data.matches || []);
        setActivities(activityData.activities || []);
        setClaims(queueData.claims || []);
        setAiStatus(ai);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);
  return (
    <div className="mx-auto max-w-5xl">
      <section className="mb-6 rounded-3xl border border-indigo-400/15 bg-slate-800/70 px-6 py-8">
        <div className="flex items-center gap-4"><div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/20 bg-indigo-400/10"><Sparkles className="h-6 w-6 text-indigo-300" /></div><div><h2 className="text-2xl font-bold">AI Detective Matches</h2><p className="mt-1 text-sm text-slate-400">Genuine similarity scores with structured evidence. These are not ownership probabilities.</p></div></div>
        <p className={`mt-4 text-xs ${aiStatus?.available ? "text-emerald-300" : "text-amber-300"}`}>
          Gemini status: {aiStatus?.available ? "available" : aiStatus?.configured ? "unavailable — structured fallback enabled" : "not configured — structured fallback enabled"}
        </p>
      </section>
      {error ? <ErrorState message={error} onRetry={load} /> : loading ? <LoadingState rows={3} /> : matches.length === 0 ? (
        <div className="rounded-2xl border border-slate-700/70 bg-slate-800/40 py-14 text-center text-sm text-slate-400">No potential matches are currently available. New reports are evaluated automatically.</div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {matches.map((match) => (
            <article key={match._id} className="rounded-2xl border border-slate-700/70 bg-slate-800/60 p-5">
              <div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-500">{match.matchingMode === "ai_multimodal" ? "AI multimodal" : match.matchingMode === "ai_text" ? "AI text" : "Structured fallback"}</p><h3 className="mt-1 font-bold text-slate-100">{match.lostItem?.itemName} ↔ {match.foundItem?.itemName}</h3></div><div className="text-right"><p className="text-2xl font-bold text-indigo-300">{match.overallScore}</p><p className="text-[10px] uppercase text-slate-500">similarity</p></div></div>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">{match.evidenceSummary}</p>
              <p className="mt-2 text-xs text-slate-500">{match.lostItem?.location} • {match.foundItem?.location} · {match.status}</p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {[["Visual", match.scoreBreakdown?.visual], ["Text", match.scoreBreakdown?.text], ["Attributes", match.scoreBreakdown?.attributes], ["Location", match.scoreBreakdown?.location], ["Time", match.scoreBreakdown?.time]].map(([label, value]) => (
                  <div key={label}><div className="mb-1 flex justify-between text-xs text-slate-500"><span>{label}</span><span>{value || 0}%</span></div><div className="h-1.5 rounded-full bg-slate-700"><div className="h-full rounded-full bg-indigo-400" style={{ width: `${value || 0}%` }} /></div></div>
                ))}
              </div>
              {!match.canReview && !["under_review", "approved", "recovered"].includes(match.status) && <button onClick={async () => {
                try {
                  const data = await startVerification(match._id);
                  setVerification({ matchId: match._id, ...data.verification });
                  setAnswers(data.verification.questions.map(() => ({ answer: "" })));
                } catch (err) { setError(err.message); }
              }} className="mt-5 w-full rounded-xl border border-indigo-400/30 bg-indigo-400/10 px-4 py-2.5 text-sm font-bold text-indigo-200 hover:bg-indigo-400/15">Start ownership verification</button>}
            </article>
          ))}
        </div>
      )}
      {!loading && claims.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-4 text-xl font-bold">Claims requiring your review</h2>
          <div className="space-y-4">{claims.map((claim) => (
            <article key={claim.matchId} className="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-5">
              <h3 className="font-bold">{claim.lostItem} ↔ {claim.foundItem}</h3>
              <p className="mt-1 text-xs text-slate-500">Similarity {claim.score} · claimant attempts: {claim.attemptCount}</p>
              {claim.answers.map((answer) => <div key={answer.question} className="mt-3 rounded-xl bg-slate-950/40 p-3"><p className="text-xs text-slate-500">{answer.question}</p><p className="mt-1 text-sm text-slate-200">{answer.answer}</p></div>)}
              <div className="mt-4 flex gap-3">
                <button onClick={async () => { try { const result = await reviewVerification(claim.matchId, "approved"); setHandover({ matchId: claim.matchId, code: result.handoverCode }); load(); } catch (err) { setError(err.message); } }} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600/20 py-2.5 text-sm font-bold text-emerald-300"><Check className="h-4 w-4" />Approve for recovery</button>
                <button onClick={async () => { try { await reviewVerification(claim.matchId, "rejected"); load(); } catch (err) { setError(err.message); } }} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-400/20 py-2.5 text-sm font-bold text-red-300"><X className="h-4 w-4" />Reject claim</button>
              </div>
            </article>
          ))}</div>
        </section>
      )}
      {!loading && activities.length > 0 && (
        <section className="mt-8 rounded-2xl border border-slate-700/70 bg-slate-800/40 p-5">
          <h2 className="flex items-center gap-2 font-bold"><Activity className="h-4 w-4 text-indigo-300" />Detective activity</h2>
          <div className="mt-4 space-y-3">{activities.map((entry) => <div key={entry._id} className="flex items-start justify-between gap-4 border-l border-indigo-400/30 pl-4"><div><p className="text-sm font-semibold text-slate-200">{entry.agentName}</p><p className="text-xs text-slate-400">{entry.operation}</p><p className="mt-1 text-xs text-slate-500">{entry.summary}</p></div><span className="text-[10px] uppercase text-slate-500">{entry.status}</span></div>)}</div>
        </section>
      )}
      {verification && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4">
          <form onSubmit={async (event) => { event.preventDefault(); setSubmitting(true); try { await submitVerification(verification.matchId, answers); setVerification(null); load(); } catch (err) { setError(err.message); } finally { setSubmitting(false); } }} className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <h3 className="text-xl font-bold">Ownership verification</h3>
            <p className="mt-2 text-sm text-slate-400">These answers are reviewed by an authorized finder or administrator.</p>
            {verification.questions.map((question, index) => <label key={question.question} className="mt-5 block text-sm text-slate-300">{question.question}<textarea required value={answers[index]?.answer || ""} onChange={(e) => setAnswers((current) => current.map((answer, i) => i === index ? { answer: e.target.value } : answer))} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 outline-none" rows={3} /></label>)}
            <div className="mt-6 flex gap-3"><button type="button" onClick={() => setVerification(null)} className="flex-1 rounded-xl border border-slate-700 py-3 text-sm">Cancel</button><button disabled={submitting} className="flex-1 rounded-xl bg-indigo-500 py-3 text-sm font-bold">{submitting ? <LoaderCircle className="mx-auto h-4 w-4 animate-spin" /> : "Submit for review"}</button></div>
          </form>
        </div>
      )}
      {handover && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6">
            <h3 className="text-xl font-bold text-emerald-300">Claim approved</h3>
            <p className="mt-2 text-sm text-slate-400">Share this single-use code with the claimant at the designated campus collection desk.</p>
            <p className="mt-4 rounded-xl bg-slate-950 p-4 text-center font-mono text-2xl tracking-[0.3em]">{handover.code}</p>
            <label className="mt-5 block text-sm text-slate-300">Confirm collection code<input value={handover.confirmCode || ""} onChange={(event) => setHandover((current) => ({ ...current, confirmCode: event.target.value }))} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3" /></label>
            <button onClick={async () => { try { await confirmRecovery(handover.matchId, handover.confirmCode); setHandover(null); load(); } catch (err) { setError(err.message); } }} className="mt-4 w-full rounded-xl bg-indigo-500 py-3 text-sm font-bold">Confirm handover</button>
            <button onClick={() => setHandover(null)} className="mt-2 w-full rounded-xl border border-slate-700 py-2 text-sm">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
