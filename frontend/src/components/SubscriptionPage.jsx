import { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  Crown,
  Eye,
  Heart,
  Loader2,
  Lock,
  MapPin,
  Radar,
  Share2,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  buildPlanComparison,
  formatRadiusLabel,
  getProRadiusOptions,
} from "../constants/events";
import { useAuth } from "../contexts/AuthContext";
import { useAppConfig } from "../contexts/AppConfigContext";
import { useRouter } from "../contexts/RouterContext";
import { eventsService } from "../services/eventsService";
import { formatEventDateTime } from "../utils/date";
import {
  getEventStatus,
  getRemainingHostDeleteMinutes,
  getStatusBadgeClasses,
  getStatusLabel,
} from "../utils/eventStatus";
import ShareEventModal from "./ShareEventModal";

export default function SubscriptionPage({ onToast }) {
  const { user, isPro, changeSubscriptionTier } = useAuth();
  const config = useAppConfig();
  const { navigate } = useRouter();
  const freeRadiusLabel = formatRadiusLabel(config.free_tier_radius_meters);
  const proRadiusLabel = formatRadiusLabel(config.pro_tier_radius_meters);
  const proStepsLabel = getProRadiusOptions(config.pro_tier_radius_meters)
    .map(formatRadiusLabel)
    .join(" / ");
  const planRows = buildPlanComparison(config);
  const [updatingTier, setUpdatingTier] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [myEvents, setMyEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [shareEvent, setShareEvent] = useState(null);

  const loadMyEvents = useCallback(async () => {
    if (!user) return;
    setLoadingEvents(true);
    try {
      const data = await eventsService.getMyEvents();
      setMyEvents(data || []);
    } catch {
      setMyEvents([]);
    } finally {
      setLoadingEvents(false);
    }
  }, [user]);

  useEffect(() => {
    loadMyEvents();
  }, [loadMyEvents]);

  async function handleSelectTier(tier) {
    setUpdatingTier(true);
    setErrorMsg("");
    try {
      await changeSubscriptionTier(tier);
      onToast?.(
        tier === "paid"
          ? `Welcome to AttendMyEvent Pro! Your ${proRadiusLabel} radar & area pinning are now active.`
          : `Switched back to the Free plan (${freeRadiusLabel} radar).`
      );
    } catch (err) {
      setErrorMsg(err.message || "Unable to update subscription.");
    } finally {
      setUpdatingTier(false);
    }
  }

  async function handleCancelEvent(eventId) {
    if (!window.confirm("Cancel this event? Attendees will see it marked as Cancelled.")) return;
    try {
      const updated = await eventsService.cancelEvent(eventId);
      setMyEvents((prev) => prev.map((e) => (e.id === eventId ? updated : e)));
      onToast?.("Event marked as cancelled.");
    } catch (err) {
      onToast?.(err.message || "Failed to cancel event.");
    }
  }

  async function handleDeleteEvent(eventId) {
    if (!window.confirm("Permanently delete this event and its banner?")) return;
    try {
      await eventsService.deleteEvent(eventId);
      setMyEvents((prev) => prev.filter((e) => e.id !== eventId));
      onToast?.("Event deleted permanently.");
    } catch (err) {
      onToast?.(err.message || "Failed to delete event.");
    }
  }

  const totalViews = myEvents.reduce((acc, e) => acc + (e.views_count || 0), 0);
  const totalInterested = myEvents.reduce((acc, e) => acc + (e.interested_count || 0), 0);
  const totalShares = myEvents.reduce((acc, e) => acc + (e.shares_count || 0), 0);

  return (
    <div className="mx-auto max-w-[1140px] px-4 sm:px-6 lg:px-8 py-7 space-y-8">
      {/* Back navigation */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#556575] hover:text-[#17324d] cursor-pointer"
        >
          <ArrowLeft className="size-3.5" /> Back to Explore Dashboard
        </button>
      </div>

      {/* Current Subscription Status Header */}
      <section className="relative overflow-hidden rounded-2xl bg-[#17324d] p-6 sm:p-8 text-white shadow-lg">
        <div
          className="pointer-events-none absolute -top-28 right-6 size-64 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#ffc46f]">
              {isPro ? <Crown className="size-3.5" /> : <Radar className="size-3.5" />}
              {isPro ? "Pro Subscription Active" : "Free Subscription Active"}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Manage Subscription & Plans
            </h1>
            <p className="text-xs sm:text-sm text-[#cbd8e6] max-w-xl leading-relaxed">
              {isPro
                ? `You are enjoying Pro benefits via our Launch Offer (₹${config.pro_offer_price_inr}/mo instead of ₹${config.pro_original_price_inr}/mo): ${proRadiusLabel} event radar, unlimited area search & map pinning, unlimited active events, and full engagement insights.`
                : `Your current Free plan scans events within ${freeRadiusLabel} of your live GPS location (plus your own hosted events). Upgrade to Pro at ₹${config.pro_offer_price_inr} during our Launch Offer to unlock a ${proRadiusLabel} radius and explore or pin any area on the map.`}
            </p>
          </div>

          <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
            <div className="rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-left md:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#bfd0e0]">
                Active Discovery Radius
              </p>
              <p className="text-2xl font-extrabold text-white">
                {isPro ? proRadiusLabel : freeRadiusLabel}
              </p>
              <p className="text-[11px] text-[#ffc46f]">
                {isPro ? "Area search & map pin unlocked" : "Live GPS + own events"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Plan Cards Side-by-Side */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* FREE PLAN */}
        <div
          className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-2xs ${
            !isPro ? "border-[#2f6f96] ring-2 ring-[#2f6f96]/15" : "border-[#dce3ea]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[#657384]">
                Free Tier
              </span>
              {!isPro && (
                <span className="rounded-full bg-[#e8f2f8] px-2.5 py-0.5 text-[10px] font-bold text-[#24577a]">
                  Current Plan
                </span>
              )}
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-extrabold text-[#17324d]">₹0</span>
              <span className="text-xs font-medium text-[#657384]">/ month</span>
            </div>
            <p className="mt-2 text-xs text-[#657384] leading-relaxed">
              Essential hyperlocal discovery within {freeRadiusLabel} of your current spot, plus your own hosted events.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-[#3e5368]">
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span>Discover events within <strong>{freeRadiusLabel}</strong></span>
              </li>
              <li className="flex items-center gap-2 text-[#8b98a6]">
                <Lock className="size-3.5 shrink-0" />
                <span>Locked to current GPS location (no area search)</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span>Host up to {config.free_tier_max_active_events} active events & always see your own events</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span>Public Views, Interested & Shares counters</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-[#eef2f6]">
            {!isPro ? (
              <button
                type="button"
                disabled
                className="w-full rounded-xl bg-[#f1f5f9] py-2.5 text-xs font-bold text-[#657384] cursor-default"
              >
                Active Plan
              </button>
            ) : (
              <button
                type="button"
                disabled={updatingTier}
                onClick={() => handleSelectTier("free")}
                className="w-full rounded-xl border border-[#dce3ea] bg-white py-2.5 text-xs font-bold text-[#556575] hover:bg-[#f6f8fb] transition-colors cursor-pointer disabled:opacity-50"
              >
                {updatingTier ? "Updating..." : "Switch to Free Tier"}
              </button>
            )}
          </div>
        </div>

        {/* PAID / PRO PLAN WITH LAUNCH OFFER */}
        <div
          className={`relative flex flex-col justify-between rounded-2xl border-2 bg-gradient-to-b from-[#fffdf9] to-[#fff7ea] p-6 shadow-md ${
            isPro ? "border-[#f4a340] ring-2 ring-[#f4a340]/20" : "border-[#f4a340]"
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#17324d]">
                <Crown className="size-4 text-[#f4a340]" /> Pro Tier
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#17324d] px-2.5 py-0.5 text-[10px] font-bold text-[#ffc46f]">
                <Sparkles className="size-3" /> Launch Offer · 100% OFF
              </span>
            </div>

            {/* Strikethrough price -> Offer price */}
            <div className="flex items-baseline gap-2.5">
              <span className="text-lg font-bold text-[#8b98a6] line-through decoration-[#c43d4b] decoration-2">
                ₹{config.pro_original_price_inr}/mo
              </span>
              <span className="text-3xl font-extrabold text-[#17324d]">
                ₹{config.pro_offer_price_inr}
              </span>
              <span className="text-xs font-semibold text-[#556575]">/ month</span>
            </div>
            <p className="mt-2 text-xs text-[#556575] leading-relaxed">
              Full neighborhood power - expanded {proRadiusLabel} discovery, search or pin any area on the map, unlimited hosting, and Pro host prominence.
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-[#17324d]">
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span>Expanded <strong>{proRadiusLabel} discovery radius</strong> ({proStepsLabel})</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span><strong>Search or pin any area</strong> directly on the map</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span><strong>Unlimited</strong> active hosted events & Pro Star map pins</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="size-4 text-emerald-600 shrink-0" />
                <span>Host analytics insights + Post (4:5) & Story (9:16) HD Share Cards</span>
              </li>
            </ul>
          </div>

          <div className="mt-6 pt-4 border-t border-[#f4a340]/25 space-y-2">
            {isPro ? (
              <div className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white">
                <Check className="size-4" /> Pro Plan Active (₹0 Launch Offer)
              </div>
            ) : (
              <button
                type="button"
                disabled={updatingTier}
                onClick={() => handleSelectTier("paid")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2f6f96] py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#24577a] transition-colors cursor-pointer disabled:opacity-50"
              >
                {updatingTier ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Crown className="size-4 text-[#ffc46f]" />
                )}
                <span>
                  {updatingTier ? "Upgrading..." : "Upgrade to Pro Instantly - ₹0"}
                </span>
              </button>
            )}
            <p className="text-center text-[10px] text-[#788694]">
              No payment required during launch offer. Payment gateway will be added in a future release.
            </p>
          </div>
        </div>
      </section>

      {/* Full Feature Comparison Table */}
      <section className="rounded-2xl border border-[#dce3ea] bg-white overflow-hidden shadow-2xs">
        <div className="border-b border-[#eef2f6] px-5 py-4">
          <h2 className="text-base font-bold text-[#17324d]">Detailed Plan Comparison</h2>
          <p className="text-xs text-[#657384]">
            Side-by-side breakdown of Free vs Pro capabilities.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#f6f8fb] border-b border-[#dce3ea] text-[11px] font-bold uppercase tracking-wider text-[#556575]">
                <th className="py-3 px-5">Feature</th>
                <th className="py-3 px-4 text-center w-44">Free (₹0)</th>
                <th className="py-3 px-4 text-center w-52 bg-[#fff8ec] text-[#17324d]">
                  Pro (<span className="line-through text-[#8b98a6] mr-1">₹{config.pro_original_price_inr}</span>₹{config.pro_offer_price_inr} Offer)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6]">
              {planRows.map((row) => (
                <tr key={row.feature} className="hover:bg-[#fafcfe]">
                  <td className="py-3 px-5 font-medium text-[#17324d]">{row.feature}</td>
                  <td className="py-3 px-4 text-center text-[#657384]">
                    {row.free === true ? (
                      <Check className="size-4 text-emerald-600 mx-auto" />
                    ) : row.free === false ? (
                      <Lock className="size-3.5 text-slate-300 mx-auto" />
                    ) : (
                      <span>{row.free}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center font-semibold text-[#17324d] bg-[#fffdf8]">
                    {row.paid === true ? (
                      <Check className="size-4 text-emerald-600 mx-auto" />
                    ) : (
                      <span className="text-[#24577a]">{row.paid}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* My Hosted Events & Engagement Analytics */}
      <section className="rounded-2xl border border-[#dce3ea] bg-white p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#eef2f6] pb-4">
          <div>
            <h2 className="text-base font-bold text-[#17324d]">
              My Hosted Events & Engagement
            </h2>
            <p className="text-xs text-[#657384]">
              Track live clicks/views, interested attendees, and shares across events you hosted.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f6f8fb] border border-[#dce3ea] px-3 py-1.5 text-[#17324d]">
              <Eye className="size-3.5 text-[#2f6f96]" /> {totalViews} views
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f6f8fb] border border-[#dce3ea] px-3 py-1.5 text-[#17324d]">
              <Heart className="size-3.5 text-rose-500" /> {totalInterested} interested
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#f6f8fb] border border-[#dce3ea] px-3 py-1.5 text-[#17324d]">
              <Share2 className="size-3.5 text-[#f4a340]" /> {totalShares} shares
            </span>
          </div>
        </div>

        {loadingEvents ? (
          <div className="py-10 text-center text-xs text-[#657384]">
            <Loader2 className="size-5 animate-spin mx-auto mb-2 text-[#2f6f96]" />
            Loading your hosted events...
          </div>
        ) : myEvents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dce3ea] bg-[#f8fafc] py-10 text-center text-xs text-[#657384]">
            You haven’t hosted any events yet. Use the <strong>+ Host Event</strong> button in the navbar to create one!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {myEvents.map((ev) => {
              const st = getEventStatus(ev);
              const deleteMinsLeft = getRemainingHostDeleteMinutes(
                ev,
                config.host_delete_window_minutes
              );
              const canDelete = deleteMinsLeft > 0;
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-[#dce3ea] bg-[#fafcfe] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
                        {ev.category}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase border ${getStatusBadgeClasses(
                          st
                        )}`}
                      >
                        {getStatusLabel(ev)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#17324d] line-clamp-1">
                      {ev.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-[#576c7f]">
                      <MapPin className="size-3 text-[#f4a340] shrink-0" />
                      <span className="truncate">{ev.venue_name}</span>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#788898]">
                      <Calendar className="size-3 shrink-0" />
                      <span>{formatEventDateTime(ev.start_at)}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2.5 border-t border-[#e8edf2]">
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-[#556575]">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="size-3 text-[#2f6f96]" /> {ev.views_count || 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="size-3 text-rose-500" /> {ev.interested_count || 0}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Share2 className="size-3 text-[#f4a340]" /> {ev.shares_count || 0}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShareEvent(ev)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#dce3ea] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#17324d] hover:bg-[#e8f2f8] cursor-pointer"
                      >
                        <Share2 className="size-3 text-[#2f6f96]" /> Share
                      </button>
                      {ev.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() => handleCancelEvent(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                          title="Mark event as cancelled"
                        >
                          <XCircle className="size-3" /> Cancel
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteEvent(ev.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          title={`Delete available for ${deleteMinsLeft} more min (within ${config.host_delete_window_minutes}m of listing)`}
                        >
                          <Trash2 className="size-3" />
                          <span>{deleteMinsLeft}m</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <ShareEventModal
        event={shareEvent}
        isOpen={Boolean(shareEvent)}
        onClose={() => setShareEvent(null)}
        onShared={(id, shares) =>
          setMyEvents((prev) =>
            prev.map((e) => (e.id === id ? { ...e, shares_count: shares } : e))
          )
        }
      />
    </div>
  );
}
