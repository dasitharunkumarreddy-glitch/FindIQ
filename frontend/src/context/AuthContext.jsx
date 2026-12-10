import { useCallback, useEffect, useState } from "react";
import { browserLocalPersistence, onAuthStateChanged, reload, setPersistence, signOut } from "firebase/auth";
import { auth, firebaseConfigError } from "../firebase";
import { getCurrentUser, linkLegacyAccount as linkLegacyAccountRequest, provisionFindIQ } from "../services/api";
import { AuthContext } from "./authContext";

async function getOrProvisionProfile() {
  try {
    return await getCurrentUser();
  } catch (error) {
    if (error.code !== "FINDIQ_PROFILE_REQUIRED") throw error;
    return provisionFindIQ();
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [authError, setAuthError] = useState(firebaseConfigError);
  const [authErrorCode, setAuthErrorCode] = useState("");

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
          setAuthError("");
          setAuthErrorCode("");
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
            const data = await getOrProvisionProfile();
            if (active && currentRequest === requestId) setUser(data.user);
          } catch (error) {
            if (active && currentRequest === requestId) {
              setAuthError(error.message);
              setAuthErrorCode(error.code || "");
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
      const data = await getOrProvisionProfile();
      setFirebaseUser(auth.currentUser);
      setUser(data.user);
      setAuthError("");
      setAuthErrorCode("");
      return data.user;
    } catch (error) {
      setAuthError(error.message);
      setAuthErrorCode(error.code || "");
      throw error;
    }
  }, []);

  const linkLegacyAccount = useCallback(async (legacyPassword) => {
    const data = await linkLegacyAccountRequest(legacyPassword);
    setUser(data.user);
    setAuthError("");
    setAuthErrorCode("");
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    if (auth) await signOut(auth);
    setUser(null);
    setFirebaseUser(null);
    setAuthError("");
    setAuthErrorCode("");
  }, []);

  return (
    <AuthContext.Provider value={{
      user,
      firebaseUser,
      loading,
      authError,
      authErrorCode,
      refreshProfile,
      linkLegacyAccount,
      logout
    }}>
      {children}
    </AuthContext.Provider>
  );
}
