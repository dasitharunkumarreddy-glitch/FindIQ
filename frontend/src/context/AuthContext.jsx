import { useCallback, useEffect, useState } from "react";
import { browserLocalPersistence, onAuthStateChanged, reload, setPersistence, signOut } from "firebase/auth";
import { auth, firebaseConfigError } from "../firebase";
import { enrollFindIQ, getCurrentUser, linkLegacyAccount as linkLegacyAccountRequest } from "../services/api";
import { AuthContext } from "./authContext";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [enrollmentRequired, setEnrollmentRequired] = useState(false);
  const [authError, setAuthError] = useState(firebaseConfigError);

  useEffect(() => {
    let active = true;
    let requestId = 0;
    let unsubscribe;

    if (!auth) {
      return () => { active = false; };
    }

    setPersistence(auth, browserLocalPersistence)
      .then(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
          const currentRequest = ++requestId;
          setFirebaseUser(currentUser);
          setUser(null);
          setEnrollmentRequired(false);
          setAuthError("");
          if (!currentUser) {
            setLoading(false);
            return;
          }
          setLoading(true);
          if (!currentUser.emailVerified) {
            setAuthError("Verify your email address to continue.");
            setLoading(false);
            return;
          }
          try {
            const data = await getCurrentUser();
            if (active && currentRequest === requestId) setUser(data.user);
          } catch (error) {
            if (active && currentRequest === requestId) {
              if (error.code === "FINDIQ_ENROLLMENT_REQUIRED") {
                setEnrollmentRequired(true);
              } else {
                setAuthError(error.message);
              }
            }
          } finally {
            if (active && currentRequest === requestId) setLoading(false);
          }
        });
      })
      .catch((error) => {
        if (active) {
          setAuthError(error.message || "Firebase authentication could not be initialized.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) throw new Error("Sign in to continue.");
    try {
      await reload(auth.currentUser);
      if (!auth.currentUser.emailVerified) {
        throw Object.assign(new Error("Verify your email address to continue."), { code: "EMAIL_VERIFICATION_REQUIRED" });
      }
      await auth.currentUser.getIdToken(true);
      const data = await getCurrentUser();
      setFirebaseUser(auth.currentUser);
      setUser(data.user);
      setEnrollmentRequired(false);
      setAuthError("");
      return data.user;
    } catch (error) {
      if (error.code === "FINDIQ_ENROLLMENT_REQUIRED") {
        setEnrollmentRequired(true);
        setAuthError("");
      } else {
        setAuthError(error.message);
      }
      throw error;
    }
  }, []);

  const enroll = useCallback(async (demoCode) => {
    const data = await enrollFindIQ(demoCode);
    setUser(data.user);
    setEnrollmentRequired(false);
    setAuthError("");
    return data.user;
  }, []);

  const linkLegacyAccount = useCallback(async (legacyPassword) => {
    const data = await linkLegacyAccountRequest(legacyPassword);
    setUser(data.user);
    setEnrollmentRequired(false);
    setAuthError("");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    if (auth) await signOut(auth);
    setUser(null);
    setFirebaseUser(null);
    setEnrollmentRequired(false);
    setAuthError("");
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      firebaseUser,
      loading,
      enrollmentRequired,
      authError,
      refreshProfile,
      enroll,
      linkLegacyAccount,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}
