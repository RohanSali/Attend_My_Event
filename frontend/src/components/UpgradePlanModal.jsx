import { useState } from "react";
import { Check, Crown, Lock, Sparkles, X } from "lucide-react";
import {
  buildPlanComparison,
  formatRadiusLabel,
} from "../constants/events";
import { useAuth } from "../contexts/AuthContext";
import { useAppConfig } from "../contexts/AppConfigContext";
import { useRouter } from "../contexts/RouterContext";

export default function UpgradePlanModal({ isOpen, onClose, onUpgraded }) {
  const { isPro, changeSubscriptionTier } = useAuth();
  const config = useAppConfig();
  const { navigate } = useRouter();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const planRows = buildPlanComparison(config);
  const freeRadiusLabel = formatRadiusLabel(config.free_tier_radius_meters);
  const proRadiusLabel = formatRadiusLabel(config.pro_tier_radius_meters);

  async function handleUpgrade() {
    setLoading(true);
    setErrorMsg("");
    try {
      await changeSubscriptionTier("paid");
      onUpgraded?.();
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Could not activate Pro plan.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17324d]/55 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="no-scrollbar relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eef2f6] bg-white/95 backdrop-blur-xs px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-[#fff3df] text-[#b66a0b]">
              <Crown className="size-5" />
            </span>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
                LIMITED LAUNCH OFFER
              </span>
              <h2 id="upgrade-modal-title" className="text-lg font-bold text-[#17324d]">
                Compare Plans & Upgrade to Pro
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-lg text-[#657384] hover:bg-[#f3f8fb] hover:text-[#17324d] cursor-pointer"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          {/* Top Summary Price Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Free Card */}
            <div className="rounded-xl border border-[#dce3ea] bg-[#f8fafc] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#657384]">
                  Free Tier
                </span>
                {!isPro && (
                  <span className="rounded-full bg-[#e8f2f8] px-2 py-0.5 text-[10px] font-bold text-[#24577a]">
                    Current Plan
                  </span>
                )}
              </div>
              <p className="mt-2 text-2xl font-extrabold text-[#17324d]">
                ₹0<span className="text-xs font-medium text-[#657384]"> / month</span>
              </p>
              <p className="mt-1 text-xs text-[#657384]">
                Discover events within {freeRadiusLabel} of your live location (plus your own hosted events).
              </p>
            </div>

            {/* Pro Launch Offer Card */}
            <div className="relative rounded-xl border-2 border-[#f4a340] bg-gradient-to-br from-[#fffdf9] to-[#fff6e5] p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#17324d]">
                  <Crown className="size-3.5 text-[#f4a340]" /> Pro Tier
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#17324d] px-2 py-0.5 text-[10px] font-bold text-[#ffc46f]">
                  <Sparkles className="size-2.5" /> 100% OFF Offer
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="text-base font-bold text-[#8b98a6] line-through decoration-[#c43d4b] decoration-2">
                  ₹{config.pro_original_price_inr}/mo
                </span>
                <span className="text-2xl font-extrabold text-[#17324d]">
                  ₹{config.pro_offer_price_inr}
                  <span className="text-xs font-medium text-[#657384]"> / month</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-[#556575]">
                Expand radar to {proRadiusLabel}, search or pin any area on the map, and unlock unlimited hosting.
              </p>
            </div>
          </div>

          {/* Proper Comparison Table */}
          <div className="overflow-hidden rounded-xl border border-[#dce3ea]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#f6f8fb] border-b border-[#dce3ea] text-[11px] font-bold uppercase tracking-wider text-[#556575]">
                  <th className="py-2.5 px-3.5">Feature</th>
                  <th className="py-2.5 px-3 text-center w-28">Free</th>
                  <th className="py-2.5 px-3 text-center w-36 bg-[#fff8ec] text-[#17324d]">
                    Pro (₹{config.pro_offer_price_inr} Offer)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef2f6]">
                {planRows.map((row) => (
                  <tr key={row.feature} className="bg-white">
                    <td className="py-2.5 px-3.5 font-medium text-[#17324d]">
                      {row.feature}
                    </td>
                    <td className="py-2.5 px-3 text-center text-[#657384]">
                      {row.free === true ? (
                        <Check className="size-4 text-emerald-600 mx-auto" />
                      ) : row.free === false ? (
                        <Lock className="size-3.5 text-slate-300 mx-auto" />
                      ) : (
                        <span className="text-[11px]">{row.free}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-semibold text-[#17324d] bg-[#fffdf7]">
                      {row.paid === true ? (
                        <Check className="size-4 text-emerald-600 mx-auto" />
                      ) : (
                        <span className="text-[11px] text-[#24577a]">{row.paid}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* CTA Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate("/subscription");
              }}
              className="text-xs font-semibold text-[#2f6f96] hover:underline cursor-pointer"
            >
              Open full Manage Subscription page →
            </button>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none rounded-xl border border-[#dce3ea] px-4 py-2.5 text-xs font-semibold text-[#556575] hover:bg-[#f6f8fb] cursor-pointer"
              >
                Maybe Later
              </button>
              {isPro ? (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-700">
                  <Check className="size-4" /> Pro Plan Active
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleUpgrade}
                  disabled={loading}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#2f6f96] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#24577a] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Crown className="size-4 text-[#ffc46f]" />
                  <span>
                    {loading
                      ? "Activating..."
                      : `Upgrade to Pro — ₹${config.pro_offer_price_inr} Now`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
