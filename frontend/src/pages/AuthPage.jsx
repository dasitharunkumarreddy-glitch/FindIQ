import { useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { LoaderCircle, LogIn, UserPlus } from "lucide-react";
import { auth, firebaseConfigError } from "../firebase";
import { useAuth } from "../context/useAuth";

function firebaseErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "An account already uses this email. Sign in or use Google Sign-In.",
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a stronger password with at least 6 characters.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before completing.",
    "auth/popup-blocked": "Allow popups for this site and try Google Sign-In again.",
    "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
    "auth/network-request-failed": "Firebase could not be reached. Check your connection and try again.",
  };
  return messages[error.code] || error.message || "Authentication could not be completed.";
}

export default function AuthPage({ mode = "login" }) {
  const {
    user,
    firebaseUser,
    loading: authLoading,
    enrollmentRequired,
    authError,
    refreshProfile,
    enroll,
    linkLegacyAccount,
    logout,
  } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ name: "", email: "", password: "", demoCode: "", legacyPassword: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [legacyConflict, setLegacyConflict] = useState(false);
  const isRegister = mode === "register";

  if (user) return <Navigate to={location.state?.from || "/"} replace />;

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const submitCredentials = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (forgotPassword) {
        await sendPasswordResetEmail(auth, form.email.trim());
        setNotice("If an account exists for that email, Firebase has sent password-reset instructions.");
      } else if (isRegister) {
        const credential = await createUserWithEmailAndPassword(auth, form.email.trim(), form.password);
        if (form.name.trim()) await updateProfile(credential.user, { displayName: form.name.trim() });
        await sendEmailVerification(credential.user);
        setNotice("Account created. Verify your email, then complete FindIQ enrollment with the demo access code.");
      } else {
        const credential = await signInWithEmailAndPassword(auth, form.email.trim(), form.password);
        await reload(credential.user);
        if (!credential.user.emailVerified) {
          setNotice("Verify your email before accessing FindIQ. You can resend the verification email below.");
        }
      }
    } catch (submitError) {
      setError(firebaseErrorMessage(submitError));
    } finally {
      setLoading(false);
    }
  };

  const continueWithGoogle = async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (googleError) {
      setError(firebaseErrorMessage(googleError));
    } finally {
      setLoading(false);
    }
  };

  const resendVerification = async () => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (!auth.currentUser) throw new Error("Sign in again to resend the verification email.");
      await sendEmailVerification(auth.currentUser);
      setNotice("A new verification email has been sent.");
    } catch (verificationError) {
      setError(firebaseErrorMessage(verificationError));
    } finally {
      setLoading(false);
    }
  };

  const completeEnrollment = async () => {
    setLoading(true);
    setError("");
    setNotice("");
    setLegacyConflict(false);
    try {
      if (!auth.currentUser) throw new Error("Sign in again to continue.");
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) {
        await sendEmailVerification(auth.currentUser);
        setNotice("Your email is not verified yet. A verification email has been sent.");
        return;
      }
      await auth.currentUser.getIdToken(true);
      await enroll(form.demoCode);
    } catch (enrollmentError) {
      if (enrollmentError.code === "LEGACY_ACCOUNT_CONFLICT") {
        setLegacyConflict(true);
      } else {
        setError(enrollmentError.message || "FindIQ enrollment could not be completed.");
      }
    } finally {
      setLoading(false);
    }
  };

  const linkExistingAccount = async () => {
    setLoading(true);
    setError("");
    try {
      await linkLegacyAccount(form.legacyPassword);
    } catch (linkError) {
      setError(linkError.message || "The existing FindIQ account could not be linked.");
    } finally {
      setLoading(false);
    }
  };

  const leaveFirebaseAccount = async () => {
    setLoading(true);
    setError("");
    try {
      await logout();
    } catch (logoutError) {
      setError(logoutError.message || "Sign out could not be completed.");
    } finally {
      setLoading(false);
    }
  };

  const retryProfile = async () => {
    setLoading(true);
    setError("");
    try {
      await refreshProfile();
    } catch (retryError) {
      setError(retryError.message || "FindIQ account status could not be checked.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#0B1120] text-indigo-300"><LoaderCircle className="h-6 w-6 animate-spin" /></div>;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] px-4 py-8 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-700/70 bg-slate-800/70 p-6 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500">
            {isRegister ? <UserPlus className="h-5 w-5" /> : <LogIn className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold">{firebaseUser ? "Complete FindIQ access" : forgotPassword ? "Reset your password" : isRegister ? "Create your account" : "Welcome back"}</h1>
            <p className="text-sm text-slate-400">Secure access to FindIQ</p>
          </div>
        </div>

        {(error || authError || firebaseConfigError) && (
          <div role="alert" className="mb-4 rounded-lg border border-red-400/20 bg-red-400/10 px-3 py-2 text-sm text-red-300">
            {error || authError || firebaseConfigError}
          </div>
        )}
        {notice && <div role="status" className="mb-4 rounded-lg border border-indigo-400/20 bg-indigo-400/10 px-3 py-2 text-sm text-indigo-200">{notice}</div>}

        {firebaseUser ? (
          <div>
            <p className="mb-4 text-sm text-slate-300">
              Signed in as <span className="font-semibold">{firebaseUser.email}</span>.
              {!firebaseUser.emailVerified && " Verify this email before continuing."}
            </p>
            {legacyConflict ? (
              <>
                <p className="mb-4 text-sm text-slate-400">This email belongs to an existing FindIQ profile. Confirm its existing password to link that profile and preserve its reports and role.</p>
                <label className="block text-sm text-slate-300">
                  Existing FindIQ password
                  <input required type="password" autoComplete="current-password" value={form.legacyPassword} onChange={updateField("legacyPassword")} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" />
                </label>
                <button disabled={loading} onClick={linkExistingAccount} className="mt-5 w-full rounded-xl bg-indigo-500 py-3 text-sm font-bold disabled:opacity-60">{loading ? "Linking..." : "Link existing FindIQ account"}</button>
              </>
            ) : (
              <>
                {(enrollmentRequired || !firebaseUser.emailVerified) && <p className="mb-4 text-sm text-slate-400">Enter the hackathon access code to enroll this Firebase account in FindIQ. Existing enrolled users do not need a code.</p>}
                {(enrollmentRequired || !firebaseUser.emailVerified) && (
                  <label className="block text-sm text-slate-300">
                    Hackathon demo access code
                    <input required value={form.demoCode} onChange={updateField("demoCode")} autoComplete="off" className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" />
                  </label>
                )}
                {!enrollmentRequired && authError && <button disabled={loading} onClick={retryProfile} className="mt-3 text-sm font-semibold text-indigo-300">Retry account verification</button>}
                <button disabled={loading || Boolean(firebaseConfigError)} onClick={completeEnrollment} className="mt-5 w-full rounded-xl bg-indigo-500 py-3 text-sm font-bold disabled:opacity-60">
                  {loading ? "Checking account..." : firebaseUser.emailVerified ? "Continue to FindIQ" : "I've verified my email"}
                </button>
                {!firebaseUser.emailVerified && <button disabled={loading} onClick={resendVerification} className="mt-3 w-full rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-300 disabled:opacity-60">Resend verification email</button>}
              </>
            )}
            <button disabled={loading} onClick={leaveFirebaseAccount} className="mt-3 w-full rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-300 disabled:opacity-60">Sign out</button>
          </div>
        ) : (
          <>
            <form onSubmit={submitCredentials}>
              {isRegister && !forgotPassword && (
                <label className="mb-4 block text-sm text-slate-300">
                  Full name
                  <input required minLength={2} maxLength={100} value={form.name} onChange={updateField("name")} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" />
                </label>
              )}
              <label className="mb-4 block text-sm text-slate-300">
                Email
                <input required type="email" autoComplete="email" value={form.email} onChange={updateField("email")} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" />
              </label>
              {!forgotPassword && (
                <label className="block text-sm text-slate-300">
                  Password
                  <input required type="password" minLength={6} autoComplete={isRegister ? "new-password" : "current-password"} value={form.password} onChange={updateField("password")} className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 outline-none focus:border-indigo-400" />
                </label>
              )}
              <button disabled={loading || Boolean(firebaseConfigError)} className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-3 text-sm font-bold hover:bg-indigo-400 disabled:opacity-60">
                {loading && <LoaderCircle className="h-4 w-4 animate-spin" />}
                {forgotPassword ? "Send reset email" : isRegister ? "Create account" : "Sign in"}
              </button>
            </form>

            {!forgotPassword && (
              <>
                <div className="my-4 flex items-center gap-3 text-xs uppercase text-slate-500"><span className="h-px flex-1 bg-slate-700" />or<span className="h-px flex-1 bg-slate-700" /></div>
                <button disabled={loading || Boolean(firebaseConfigError)} onClick={continueWithGoogle} className="w-full rounded-xl border border-slate-600 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700/50 disabled:opacity-60">
                  Continue with Google
                </button>
              </>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 text-center text-sm text-slate-400">
              {forgotPassword ? (
                <button onClick={() => { setForgotPassword(false); setError(""); setNotice(""); }} className="font-semibold text-indigo-300">Back to sign in</button>
              ) : (
                <>
                  {!isRegister && <button onClick={() => { setForgotPassword(true); setError(""); setNotice(""); }} className="font-semibold text-indigo-300">Forgot password?</button>}
                  <span>{isRegister ? "Already have an account?" : "New to FindIQ?"}</span>
                  <a href={isRegister ? "/login" : "/register"} className="font-semibold text-indigo-300">{isRegister ? "Sign in" : "Create account"}</a>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
