import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
} from "react";
import { subscribeToAuthChanges } from "../services/authService";
import { userService } from "../services/userService";
import { FREE_RADIUS_METERS } from "../constants/events";

export const AuthContext = createContext(null);

const DEFAULT_SUBSCRIPTION = {
  tier: "free",
  status: "active",
  radius_meters: FREE_RADIUS_METERS,
  can_change_area: false,
  original_price_inr: 0,
  current_price_inr: 0,
  offer_label: "Free Forever",
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [claimsAdmin, setClaimsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const readTokenClaims = useCallback(async (firebaseUser, forceRefresh = false) => {
    if (!firebaseUser) {
      setClaimsAdmin(false);
      return false;
    }
    try {
      const tokenResult = await firebaseUser.getIdTokenResult(forceRefresh);
      const admin = Boolean(
        tokenResult?.claims?.admin === true || tokenResult?.claims?.role === "admin"
      );
      setClaimsAdmin(admin);
      return admin;
    } catch {
      setClaimsAdmin(false);
      return false;
    }
  }, []);

  const fetchProfile = useCallback(async (currentUser) => {
    if (!currentUser) {
      setProfile(null);
      return;
    }
    try {
      const p = await userService.syncProfile({
        display_name: currentUser.displayName || "",
        photo_url: currentUser.photoURL || "",
      });
      setProfile(p);
    } catch {
      setProfile({
        uid: currentUser.uid,
        email: currentUser.email,
        display_name:
          currentUser.displayName || currentUser.email?.split("@")[0] || "User",
        photo_url: currentUser.photoURL || "",
        city: "",
        age: null,
        bio: "",
        is_admin: false,
        subscription: DEFAULT_SUBSCRIPTION,
      });
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        await Promise.all([
          readTokenClaims(currentUser, false),
          fetchProfile(currentUser),
        ]);
      } else {
        setClaimsAdmin(false);
        setProfile(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, [fetchProfile, readTokenClaims]);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    try {
      const p = await userService.getProfile();
      setProfile(p);
      return p;
    } catch {
      return null;
    }
  }, [user]);

  const refreshClaims = useCallback(async () => {
    if (!user) return false;
    const isAdminNow = await readTokenClaims(user, true);
    await refreshProfile();
    return isAdminNow;
  }, [user, readTokenClaims, refreshProfile]);

  const changeSubscriptionTier = useCallback(
    async (tier) => {
      if (!user) throw new Error("Sign in required.");
      const updatedProfile = await userService.updateSubscription(tier);
      setProfile(updatedProfile);
      return updatedProfile;
    },
    [user]
  );

  const subscription = useMemo(
    () => profile?.subscription || DEFAULT_SUBSCRIPTION,
    [profile]
  );

  const isPro = subscription.tier === "paid";
  const isAdmin = Boolean(claimsAdmin || profile?.is_admin);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        setProfile,
        subscription,
        isPro,
        isAdmin,
        loading,
        refreshProfile,
        refreshClaims,
        changeSubscriptionTier,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
