import { useState, useRef, useEffect } from "react";
import {
  Compass,
  Crown,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useAppConfig } from "../contexts/AppConfigContext";
import { useRouter } from "../contexts/RouterContext";
import { formatRadiusLabel } from "../constants/events";
import { logoutUser } from "../services/authService";
import { userService } from "../services/userService";

export default function Navbar({ onOpenHostModal, onOpenAuthModal }) {
  const { user, profile, setProfile, isPro, isAdmin } = useAuth();
  const config = useAppConfig();
  const { pathname, navigate } = useRouter();
  const freeRadiusLabel = formatRadiusLabel(config.free_tier_radius_meters);
  const proRadiusLabel = formatRadiusLabel(config.pro_tier_radius_meters);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [form, setForm] = useState({
    display_name: "",
    city: "",
    age: "",
    bio: "",
  });

  const popupRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (popupRef.current && !popupRef.current.contains(e.target)) {
        setIsProfileOpen(false);
        setIsEditing(false);
      }
    }
    if (isProfileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isProfileOpen]);

  function openEditMode() {
    setForm({
      display_name: profile?.display_name || user?.displayName || "",
      city: profile?.city || "",
      age:
        profile?.age !== null && profile?.age !== undefined
          ? String(profile.age)
          : "",
      bio: profile?.bio || "",
    });
    setErrorMsg("");
    setIsEditing(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg("");
    setSaveSuccess(false);

    try {
      const updates = {
        display_name: form.display_name.trim(),
        city: form.city.trim(),
        age: form.age ? parseInt(form.age, 10) : null,
        bio: form.bio.trim(),
      };
      const updated = await userService.updateProfile(updates);
      setProfile((prev) => ({ ...prev, ...updated }));
      setIsEditing(false);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      setErrorMsg(err.message || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setIsProfileOpen(false);
    setIsEditing(false);
    await logoutUser();
    navigate("/");
  }

  const displayName =
    profile?.display_name || user?.displayName || user?.email?.split("@")[0] || "User";
  const initials = displayName.charAt(0).toUpperCase();
  const isExploreActive = pathname === "/" || pathname.startsWith("/event/");
  const isSubActive = pathname === "/subscription";
  const isAdminActive = pathname === "/admin82ohan";

  return (
    <header className="sticky top-0 z-40 w-full h-[56px] border-b border-[#dce3ea] bg-white/95 backdrop-blur-md">
      <div className="flex h-full w-full items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo & Nav */}
        <div className="flex items-center gap-6 lg:gap-10">
          {/* Exact Logo & Title preserved */}
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-[9px] text-[17px] font-extrabold tracking-[-0.7px] text-[#17324d] cursor-pointer focus:outline-none max-[420px]:gap-1.5 max-[420px]:text-sm"
            aria-label="AttendMyEvent home"
          >
            <span
              className="grid size-[28px] shrink-0 place-items-center rounded-[9px_9px_9px_3px] bg-[#2f6f96] text-[19px] font-bold tracking-[-2px] text-white shadow-xs"
              aria-hidden="true"
            >
              a
            </span>
            <span>
              attend<span className="font-medium text-[#2f6f96]">my</span>event
            </span>
          </button>

          {/* Navigation links */}
          <nav
            className="hidden sm:flex items-center gap-1 text-[13px] font-medium"
            aria-label="Main navigation"
          >
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate("/")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    isExploreActive
                      ? "bg-[#e8f2f8] text-[#17324d] font-semibold"
                      : "text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d]"
                  }`}
                >
                  <Compass className="size-3.5 text-[#2f6f96]" />
                  <span>Explore</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/subscription")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    isSubActive
                      ? "bg-[#e8f2f8] text-[#17324d] font-semibold"
                      : "text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d]"
                  }`}
                >
                  <Crown className="size-3.5 text-[#f4a340]" />
                  <span>Plans</span>
                  {!isPro && (
                    <span className="rounded-full bg-[#fff3df] border border-[#f4a340]/40 px-1.5 py-0.2 text-[9px] font-bold text-[#b66a0b]">
                      ₹{config.pro_offer_price_inr} Offer
                    </span>
                  )}
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => navigate("/admin82ohan")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      isAdminActive
                        ? "bg-[#17324d] text-white font-semibold"
                        : "text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d]"
                    }`}
                  >
                    <ShieldCheck className="size-3.5" />
                    <span>Admin</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <a
                  href="#how-it-works"
                  className="px-3 py-1.5 rounded-lg text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d] transition-colors"
                >
                  How it works
                </a>
                <a
                  href="#categories"
                  className="px-3 py-1.5 rounded-lg text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d] transition-colors"
                >
                  Categories
                </a>
                <a
                  href="#plans-preview"
                  className="px-3 py-1.5 rounded-lg text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d] transition-colors"
                >
                  Pricing
                </a>
              </>
            )}
          </nav>
        </div>

        {/* Right: Single Primary Host Event CTA (logged-in) + Profile Avatar */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {user ? (
            <>
              {/* Active plan pill */}
              <button
                type="button"
                onClick={() => navigate("/subscription")}
                className={`hidden md:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                  isPro
                    ? "bg-[#fff3df] border-[#f4a340]/50 text-[#9c5a09] hover:bg-[#ffe8c2]"
                    : "bg-[#f6f8fb] border-[#dce3ea] text-[#556575] hover:border-[#2f6f96] hover:text-[#17324d]"
                }`}
                title="Manage subscription"
              >
                {isPro ? (
                  <>
                    <Crown className="size-3 text-[#f4a340]" />
                    <span>Pro · {proRadiusLabel}</span>
                  </>
                ) : (
                  <>
                    <MapPin className="size-3 text-[#2f6f96]" />
                    <span>Free · {freeRadiusLabel}</span>
                  </>
                )}
              </button>

              {/* Single non-redundant Host Event button */}
              <button
                type="button"
                onClick={onOpenHostModal}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2f6f96] px-3.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-[#24577a] active:scale-[0.98] cursor-pointer"
              >
                <Plus className="size-3.5 stroke-[2.5]" />
                <span>Host Event</span>
              </button>

              {/* Profile Icon & Popup */}
              <div className="relative" ref={popupRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen((prev) => !prev);
                    setIsEditing(false);
                  }}
                  className="flex size-9 items-center justify-center rounded-full border-2 border-[#dce3ea] bg-[#17324d] text-xs font-bold text-white shadow-xs transition-all hover:border-[#2f6f96] hover:ring-2 hover:ring-[#2f6f96]/20 focus:outline-none cursor-pointer"
                  aria-label="User profile menu"
                  aria-expanded={isProfileOpen}
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName}
                      className="size-full rounded-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </button>

                {/* In-place Profile CRUD + Subscription Popup (hidden scrollbar) */}
                {isProfileOpen && (
                  <div
                    className="no-scrollbar absolute right-0 top-11 z-50 w-[330px] sm:w-[360px] max-h-[82vh] overflow-y-auto rounded-2xl border border-[#dce3ea] bg-white p-4 shadow-[0_18px_48px_rgba(23,50,77,0.18)]"
                    role="dialog"
                    aria-label="Account profile"
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between border-b border-[#eef2f6] pb-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#17324d] text-white font-bold text-sm">
                          {user.photoURL ? (
                            <img
                              src={user.photoURL}
                              alt=""
                              className="size-full rounded-full object-cover"
                            />
                          ) : (
                            <span>{initials}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="font-semibold text-sm text-[#17324d] truncate">
                              {displayName}
                            </p>
                            {isPro && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fff3df] px-1.5 py-0.5 text-[9px] font-bold text-[#b66a0b]">
                                <Crown className="size-2.5" /> PRO
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#657384] truncate">{user.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(false);
                          setIsEditing(false);
                        }}
                        className="grid size-7 place-items-center rounded-lg text-[#657384] hover:bg-[#f3f8fb] hover:text-[#17324d] cursor-pointer"
                        aria-label="Close"
                      >
                        <X className="size-4" />
                      </button>
                    </div>

                    {saveSuccess && (
                      <div className="mb-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-700">
                        Profile saved successfully.
                      </div>
                    )}

                    {errorMsg && (
                      <div className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                        {errorMsg}
                      </div>
                    )}

                    {/* Subscription Quick Card inside Profile Popup */}
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsProfileOpen(false);
                          navigate("/subscription");
                        }}
                        className={`mb-3.5 w-full flex items-center justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          isPro
                            ? "border-[#f4a340]/40 bg-gradient-to-r from-[#fff8ec] to-[#fff3df] hover:border-[#f4a340]"
                            : "border-[#c8dfed] bg-gradient-to-r from-[#f3f8fb] to-[#e8f2f8] hover:border-[#2f6f96]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`grid size-8 place-items-center rounded-lg ${
                              isPro
                                ? "bg-[#f4a340] text-[#17324d]"
                                : "bg-[#2f6f96] text-white"
                            }`}
                          >
                            {isPro ? (
                              <Crown className="size-4" />
                            ) : (
                              <Sparkles className="size-4" />
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#17324d]">
                              Manage Subscription
                            </p>
                            <p className="text-[10px] text-[#556575]">
                              {isPro
                                ? `Pro Plan Active · ${proRadiusLabel} radius unlocked`
                                : `Free Plan (${freeRadiusLabel}) · Upgrade ₹${config.pro_offer_price_inr} Offer`}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#2f6f96]">→</span>
                      </button>
                    )}

                    {!isEditing ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between items-center py-1.5 border-b border-[#f1f5f9]">
                          <span className="text-[#657384] flex items-center gap-1.5">
                            <User className="size-3.5" /> Name
                          </span>
                          <span className="text-[#17324d] font-semibold truncate max-w-[180px]">
                            {profile?.display_name || user.displayName || "Not set"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-[#f1f5f9]">
                          <span className="text-[#657384] flex items-center gap-1.5">
                            <MapPin className="size-3.5" /> City
                          </span>
                          <span className="text-[#17324d] font-semibold">
                            {profile?.city || "Not set"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center py-1.5 border-b border-[#f1f5f9]">
                          <span className="text-[#657384]">Age</span>
                          <span className="text-[#17324d] font-semibold">
                            {profile?.age ? `${profile.age} yrs` : "Not set"}
                          </span>
                        </div>
                        <div className="pt-1 pb-1.5">
                          <span className="text-[#657384] block mb-1">Bio</span>
                          <p className="text-[#17324d] text-xs leading-relaxed bg-[#f6f8fb] px-2.5 py-2 rounded-lg border border-[#eef2f6]">
                            {profile?.bio || "No bio added yet."}
                          </p>
                        </div>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsProfileOpen(false);
                              navigate("/admin82ohan");
                            }}
                            className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#17324d]/20 bg-[#17324d]/5 py-2 text-xs font-semibold text-[#17324d] hover:bg-[#17324d]/10 transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="size-3.5" />
                            <span>Open Admin Panel</span>
                          </button>
                        )}

                        <div className="pt-2 flex gap-2 border-t border-[#eef2f6]">
                          <button
                            type="button"
                            onClick={openEditMode}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2f6f96] py-2 text-xs font-semibold text-[#2f6f96] hover:bg-[#e8f2f8] transition-colors cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                            <span>Edit Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-[#c43d4b] hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            <LogOut className="size-3.5" />
                            <span>Sign out</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSaveProfile} className="space-y-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                            Display Name
                          </label>
                          <input
                            type="text"
                            className="w-full h-9 px-3 text-xs rounded-lg border border-[#dce3ea] bg-[#f6f8fb] text-[#17324d] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/25"
                            value={form.display_name}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, display_name: e.target.value }))
                            }
                            required
                            maxLength={80}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                              City
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. Pune"
                              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dce3ea] bg-[#f6f8fb] text-[#17324d] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/25"
                              value={form.city}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, city: e.target.value }))
                              }
                              maxLength={100}
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                              Age
                            </label>
                            <input
                              type="number"
                              min="13"
                              max="120"
                              placeholder="24"
                              className="w-full h-9 px-3 text-xs rounded-lg border border-[#dce3ea] bg-[#f6f8fb] text-[#17324d] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/25"
                              value={form.age}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, age: e.target.value }))
                              }
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                            Short Bio
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Community organizer, weekend runner..."
                            className="w-full p-2.5 text-xs rounded-lg border border-[#dce3ea] bg-[#f6f8fb] text-[#17324d] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/25 resize-none"
                            value={form.bio}
                            onChange={(e) =>
                              setForm((f) => ({ ...f, bio: e.target.value }))
                            }
                            maxLength={300}
                          />
                        </div>
                        <div className="flex gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditing(false);
                              setErrorMsg("");
                            }}
                            className="flex-1 rounded-lg border border-[#dce3ea] py-2 text-xs font-semibold text-[#556575] hover:bg-[#f6f8fb] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="flex-1 rounded-lg bg-[#2f6f96] py-2 text-xs font-semibold text-white hover:bg-[#24577a] disabled:opacity-50 cursor-pointer"
                          >
                            {saving ? "Saving..." : "Save Profile"}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              {pathname === "/" ? (
                <a
                  href="#auth-section"
                  className="rounded-lg bg-[#2f6f96] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#24577a]"
                >
                  Sign in
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenAuthModal) {
                      onOpenAuthModal();
                    } else {
                      navigate("/");
                    }
                  }}
                  className="rounded-lg bg-[#2f6f96] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#24577a] cursor-pointer"
                >
                  Sign in
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
