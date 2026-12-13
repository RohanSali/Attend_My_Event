import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import {
  loginUser,
  registerUser,
  loginWithGoogle,
  resetPassword,
} from "../services/authService";

export default function AuthSection({ onAuthSuccess, compact = false, titleOverride }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [isReset, setIsReset] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");
    setResetSuccess(false);
    setLoading(true);

    try {
      if (isReset) {
        await resetPassword(form.email.trim());
        setResetSuccess(true);
        setLoading(false);
        return;
      }

      if (isSignUp) {
        if (!form.name.trim()) {
          throw new Error("Please enter your full name.");
        }
        await registerUser(form.name.trim(), form.email.trim(), form.password);
      } else {
        await loginUser(form.email.trim(), form.password);
      }
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err.code || err.message));
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMsg("");
    setLoading(true);
    try {
      await loginWithGoogle();
      onAuthSuccess?.();
    } catch (err) {
      setErrorMsg(formatAuthError(err.code || err.message));
    } finally {
      setLoading(false);
    }
  }

  function formatAuthError(code) {
    const str = String(code || "");
    if (str.includes("email-already-in-use"))
      return "This email is already registered. Try signing in instead.";
    if (str.includes("wrong-password") || str.includes("invalid-credential"))
      return "Incorrect email or password. Please check your credentials.";
    if (str.includes("user-not-found"))
      return "No account found with this email address.";
    if (str.includes("weak-password"))
      return "Password must be at least 6 characters long.";
    if (str.includes("invalid-email"))
      return "Please enter a valid email address.";
    if (str.includes("popup-closed-by-user"))
      return "Google sign-in popup was closed before completing.";
    return str || "Authentication failed. Please try again.";
  }

  return (
    <div
      id="auth-section"
      className={`rounded-2xl border border-[#dce3ea] bg-white shadow-[0_12px_36px_rgba(23,50,77,0.08)] ${
        compact ? "p-6" : "p-6 sm:p-7"
      }`}
    >
      {/* Mode Switch Tabs (Sign In / Sign Up) */}
      {!isReset && (
        <div className="mb-5 grid grid-cols-2 rounded-xl bg-[#f1f5f9] p-1">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(false);
              setErrorMsg("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
              !isSignUp
                ? "bg-white text-[#17324d] shadow-xs"
                : "text-[#657384] hover:text-[#17324d]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(true);
              setErrorMsg("");
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
              isSignUp
                ? "bg-white text-[#17324d] shadow-xs"
                : "text-[#657384] hover:text-[#17324d]"
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      <div className="mb-5">
        <h2 className="text-lg sm:text-xl font-bold text-[#17324d] tracking-tight">
          {titleOverride ||
            (isReset
              ? "Reset your password"
              : isSignUp
              ? "Start discovering nearby"
              : "Welcome back")}
        </h2>
        <p className="text-xs text-[#657384] mt-1 leading-relaxed">
          {isReset
            ? "Enter your email and we will send a password reset link."
            : isSignUp
            ? "Free account — unlock your live neighborhood map in seconds."
            : "Sign in to explore nearby events, host gatherings, and share invite cards."}
        </p>
      </div>

      {resetSuccess && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          Password reset link sent! Check your email inbox.
        </div>
      )}

      {errorMsg && (
        <div
          className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700"
          role="alert"
        >
          {errorMsg}
        </div>
      )}

      {/* Google OAuth Button */}
      {!isReset && (
        <>
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full h-10 flex items-center justify-center gap-2.5 rounded-xl border border-[#dce3ea] bg-white px-4 text-xs sm:text-sm font-semibold text-[#17324d] shadow-2xs hover:bg-[#f6f8fb] hover:border-[#a9c6d7] transition-all disabled:opacity-50 cursor-pointer"
          >
            <svg className="size-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <div className="relative my-4 flex items-center justify-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#e5ecf2]" />
            </div>
            <span className="relative bg-white px-3 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
              Or with email
            </span>
          </div>
        </>
      )}

      {/* Email / Password Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {isSignUp && !isReset && (
          <div>
            <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8b98a6]" />
              <input
                type="text"
                required
                placeholder="e.g. Rohan Sali"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm rounded-xl border border-[#dce3ea] bg-[#f8fafc] text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8b98a6]" />
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              className="w-full h-10 pl-9 pr-3 text-xs sm:text-sm rounded-xl border border-[#dce3ea] bg-[#f8fafc] text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
            />
          </div>
        </div>

        {!isReset && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-[#3e5368]">Password</label>
              {!isSignUp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsReset(true);
                    setErrorMsg("");
                  }}
                  className="text-[11px] font-medium text-[#2f6f96] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#8b98a6]" />
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                }
                className="w-full h-10 pl-9 pr-10 text-xs sm:text-sm rounded-xl border border-[#dce3ea] bg-[#f8fafc] text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8b98a6] hover:text-[#17324d] cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-xl bg-[#2f6f96] text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-[#24577a] transition-colors disabled:opacity-50 mt-1 cursor-pointer"
        >
          <span>
            {loading
              ? "Please wait..."
              : isReset
              ? "Send Reset Link"
              : isSignUp
              ? "Create Free Account"
              : "Sign In"}
          </span>
          {!loading && <ArrowRight className="size-4" />}
        </button>
      </form>

      {isReset && (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setIsReset(false);
              setErrorMsg("");
              setResetSuccess(false);
            }}
            className="text-xs font-semibold text-[#2f6f96] hover:underline cursor-pointer"
          >
            ← Back to Sign In
          </button>
        </div>
      )}

      <p className="mt-4 text-center text-[10px] leading-relaxed text-[#8996a3]">
        Secured by Firebase Authentication. No credit card needed.
      </p>
    </div>
  );
}
