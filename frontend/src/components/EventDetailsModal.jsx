import { useEffect, useState } from "react";
import {
  Calendar,
  Crown,
  ExternalLink,
  Eye,
  Heart,
  MapPin,
  Navigation,
  Share2,
  X,
} from "lucide-react";
import {
  getEventStatus,
  getStatusLabel,
  getStatusBadgeClasses,
} from "../utils/eventStatus";
import { formatEventRange, formatEventDateTime } from "../utils/date";
import { calculateDistanceKm, formatDistance } from "../utils/distance";
import { eventsService } from "../services/eventsService";
import { useAuth } from "../contexts/AuthContext";

function renderFormattedDescription(text) {
  if (!text) return null;
  // Safe lightweight markdown renderer (bold, italic, URLs) without dangerouslySetInnerHTML
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? "mt-1.5" : ""}>
        {tokens.map((tok, i) => {
          if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
            return (
              <strong key={i} className="font-semibold text-[#17324d]">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (/^https?:\/\//.test(tok)) {
            return (
              <a
                key={i}
                href={tok}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2f6f96] underline break-all hover:text-[#17324d]"
              >
                {tok}
              </a>
            );
          }
          return <span key={i}>{tok}</span>;
        })}
      </p>
    );
  });
}

export default function EventDetailsModal({
  event,
  onClose,
  userCoords,
  onFocusMap,
  onOpenShare,
  onEventUpdated,
}) {
  const { user } = useAuth();
  const [viewsCount, setViewsCount] = useState(event?.views_count || 0);
  const [sharesCount, setSharesCount] = useState(event?.shares_count || 0);
  const [interestedCount, setInterestedCount] = useState(event?.interested_count || 0);
  const [isInterested, setIsInterested] = useState(Boolean(event?.is_interested));
  const [togglingInterest, setTogglingInterest] = useState(false);

  // Sync local metrics when event changes & record per-user unique view on backend
  useEffect(() => {
    if (!event?.id) return;
    setViewsCount(event.views_count || 0);
    setSharesCount(event.shares_count || 0);
    setInterestedCount(event.interested_count || 0);
    setIsInterested(Boolean(event.is_interested));

    if (user) {
      eventsService
        .recordView(event.id)
        .then((res) => {
          if (res?.views_count !== undefined) {
            setViewsCount(res.views_count);
            onEventUpdated?.(event.id, { views_count: res.views_count });
          }
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?.id, user?.uid]);

  // Keep synced if parent updates shares_count externally
  useEffect(() => {
    if (event?.shares_count !== undefined) {
      setSharesCount(event.shares_count);
    }
  }, [event?.shares_count]);

  if (!event) return null;

  const status = getEventStatus(event);
  const statusLabel = getStatusLabel(event);
  const badgeClasses = getStatusBadgeClasses(status);

  const distanceKm =
    userCoords?.lat !== undefined &&
    userCoords?.lng !== undefined &&
    event.location?.lat !== undefined &&
    event.location?.lng !== undefined
      ? calculateDistanceKm(
          userCoords.lat,
          userCoords.lng,
          event.location.lat,
          event.location.lng
        )
      : null;
  const distanceText = formatDistance(distanceKm);

  const directionsUrl =
    event.location?.lat !== undefined && event.location?.lng !== undefined
      ? `https://www.google.com/maps/dir/?api=1&destination=${event.location.lat},${event.location.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          event.venue_name || event.title
        )}`;

  async function handleToggleInterested() {
    if (!user || togglingInterest) return;
    setTogglingInterest(true);
    const optimisticInterested = !isInterested;
    const optimisticCount = Math.max(0, interestedCount + (optimisticInterested ? 1 : -1));
    setIsInterested(optimisticInterested);
    setInterestedCount(optimisticCount);

    try {
      const res = await eventsService.toggleInterested(event.id);
      if (res) {
        setIsInterested(Boolean(res.is_interested));
        setInterestedCount(res.interested_count ?? optimisticCount);
        onEventUpdated?.(event.id, {
          is_interested: Boolean(res.is_interested),
          interested_count: res.interested_count ?? optimisticCount,
        });
      }
    } catch {
      // Revert on failure
      setIsInterested(!optimisticInterested);
      setInterestedCount(interestedCount);
    } finally {
      setTogglingInterest(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17324d]/50 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-details-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Hidden scrollbar popup per requirement #7 */}
      <div className="no-scrollbar relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
        {/* Cover Banner if uploaded to ImageKit */}
        {event.cover_image_url ? (
          <div className="relative h-48 sm:h-56 w-full bg-[#17324d] overflow-hidden">
            <img
              src={event.cover_image_url}
              alt={event.title}
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#17324d]/70 via-transparent to-black/25" />
            <div className="absolute top-3.5 left-4 flex items-center gap-2">
              <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#17324d] shadow-xs">
                {event.category || "Event"}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border uppercase tracking-wide shadow-xs ${badgeClasses}`}
              >
                {status === "live" && (
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
                {statusLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 grid size-8 place-items-center rounded-full bg-white/90 text-[#17324d] shadow-md hover:bg-white cursor-pointer"
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eef2f6] bg-white/95 backdrop-blur-xs px-5 py-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-[#2f6f96] uppercase tracking-wider">
                {event.category || "Event"}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide ${badgeClasses}`}
              >
                {status === "live" && (
                  <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
                {statusLabel}
              </span>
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
        )}

        {/* Modal Content */}
        <div className="p-5 sm:p-6 space-y-4">
          <h2
            id="event-details-title"
            className="text-xl sm:text-2xl font-bold text-[#17324d] leading-snug tracking-tight"
          >
            {event.title}
          </h2>

          {/* Public Engagement Stats Bar + Interactive Interested & Share */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] px-3.5 py-2.5">
            <div className="flex items-center gap-4 text-xs font-semibold text-[#556575]">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="size-3.5 text-[#2f6f96]" />
                <span>{viewsCount}</span>
                <span className="text-[11px] font-normal text-[#8996a3]">views</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart
                  className={`size-3.5 ${
                    isInterested ? "fill-rose-500 text-rose-500" : "text-rose-500"
                  }`}
                />
                <span>{interestedCount}</span>
                <span className="text-[11px] font-normal text-[#8996a3]">interested</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="size-3.5 text-[#f4a340]" />
                <span>{sharesCount}</span>
                <span className="text-[11px] font-normal text-[#8996a3]">shares</span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {user && (
                <button
                  type="button"
                  onClick={handleToggleInterested}
                  disabled={togglingInterest}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                    isInterested
                      ? "bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100"
                      : "bg-white border-[#dce3ea] text-[#17324d] hover:border-rose-300 hover:text-rose-700"
                  }`}
                >
                  <Heart
                    className={`size-3.5 ${
                      isInterested ? "fill-rose-500 text-rose-500" : ""
                    }`}
                  />
                  <span>{isInterested ? "Interested" : "I'm Interested"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onOpenShare?.({ ...event, views_count: viewsCount, shares_count: sharesCount, interested_count: interestedCount, is_interested: isInterested })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e8f2f8] border border-[#c8dfed] px-3 py-1.5 text-xs font-semibold text-[#17324d] hover:bg-[#d7eaf5] transition-colors cursor-pointer"
              >
                <Share2 className="size-3.5 text-[#2f6f96]" />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Time & Venue Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#e5ecf2] bg-white p-3.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#657384] mb-1">
                <Calendar className="size-3 text-[#2f6f96]" /> When
              </span>
              <p className="text-xs sm:text-sm font-semibold text-[#17324d]">
                {formatEventRange(event.start_at, event.end_at)}
              </p>
            </div>

            <div className="rounded-xl border border-[#e5ecf2] bg-white p-3.5">
              <span className="inline-flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-wider text-[#657384] mb-1">
                <MapPin className="size-3 text-[#f4a340]" /> Where{" "}
                {distanceText && `· ${distanceText}`}
              </span>
              <p className="text-xs sm:text-sm font-semibold text-[#17324d] truncate">
                {event.venue_name || "Location pinned on map"}
              </p>
              {event.address_text && (
                <p className="text-[11px] text-[#657384] truncate mt-0.5">
                  {event.address_text}
                </p>
              )}
            </div>
          </div>

          {/* Full Event Details */}
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-[#657384] block mb-1.5">
              About This Event
            </span>
            <div className="rounded-xl border border-[#eef2f6] bg-[#f8fafc] p-4 text-xs sm:text-sm text-[#334155] leading-relaxed">
              {event.description ? (
                renderFormattedDescription(event.description)
              ) : (
                <p className="text-[#8996a3] italic">
                  No additional description provided by the host.
                </p>
              )}
            </div>
          </div>

          {/* Host Summary Card */}
          <div className="flex items-center justify-between rounded-xl border border-[#e5ecf2] bg-white p-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 shrink-0 rounded-full bg-[#17324d] text-white flex items-center justify-center font-bold text-xs">
                {(event.host_name || "H").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold text-[#17324d] truncate">
                    {event.host_name || "Event Host"}
                  </p>
                  {event.host_tier === "paid" && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fff3df] px-1.5 py-0.5 text-[9px] font-bold text-[#b66a0b]">
                      <Crown className="size-2.5" /> Pro Host
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-[#8996a3]">
                  Published {formatEventDateTime(event.published_at || event.created_at)}
                </p>
              </div>
            </div>
          </div>

          <p className="text-[10px] text-[#8996a3] leading-relaxed">
            Event details & any entry fee instructions are provided directly by the host.
            AttendMyEvent does not collect or verify external event payments.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-[#eef2f6]">
            {onFocusMap && (
              <button
                type="button"
                onClick={() => {
                  onFocusMap(event);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce3ea] bg-white px-4 py-2 text-xs font-semibold text-[#17324d] hover:bg-[#f3f8fb] hover:border-[#2f6f96] transition-colors cursor-pointer"
              >
                <Navigation className="size-3.5 text-[#2f6f96]" />
                <span>Focus on Map</span>
              </button>
            )}
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f6f96] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24577a] transition-colors shadow-xs"
            >
              <span>Get Directions</span>
              <ExternalLink className="size-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
