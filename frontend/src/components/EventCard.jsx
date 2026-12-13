import { Calendar, Eye, Heart, MapPin, Navigation, Share2 } from "lucide-react";
import {
  getEventStatus,
  getStatusLabel,
  getStatusBadgeClasses,
} from "../utils/eventStatus";
import { formatEventDateTime } from "../utils/date";
import { calculateDistanceKm, formatDistance } from "../utils/distance";

/**
 * Compact, scannable Nearby Event card — click anywhere to open full details.
 */
export default function EventCard({
  event,
  isSelected,
  isOwnEvent = false,
  referenceCoords,
  onSelect,
  onFocusMap,
  nowTick,
}) {
  const status = getEventStatus(event, nowTick);
  const statusLabel = getStatusLabel(event, nowTick);
  const badgeClasses = getStatusBadgeClasses(status);

  const distanceKm =
    referenceCoords?.lat !== undefined &&
    referenceCoords?.lng !== undefined &&
    event.location?.lat !== undefined &&
    event.location?.lng !== undefined
      ? calculateDistanceKm(
          referenceCoords.lat,
          referenceCoords.lng,
          event.location.lat,
          event.location.lng
        )
      : null;

  const distanceText = formatDistance(distanceKm);

  return (
    <article
      data-event-card="true"
      onClick={() => onSelect?.(event)}
      tabIndex={0}
      role="button"
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(event);
        }
      }}
      className={`group relative rounded-xl border bg-white p-3 transition-all duration-150 cursor-pointer text-left ${
        isSelected
          ? "border-[#2f6f96] ring-2 ring-[#2f6f96]/20 shadow-sm bg-[#f5fafd]"
          : "border-[#dce3ea] hover:border-[#a9c6d7] hover:shadow-xs"
      }`}
    >
      <div className="flex items-start gap-2.5">
        {event.cover_image_url && (
          <img
            src={event.cover_image_url}
            alt=""
            className="size-12 shrink-0 rounded-lg object-cover border border-[#eef2f6]"
            loading="lazy"
          />
        )}

        <div className="min-w-0 flex-1">
          {/* Row 1: Category + Own Tag + Status */}
          <div className="flex items-center justify-between gap-1.5 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
                {event.category || "Community"}
              </span>
              {isOwnEvent && (
                <span className="shrink-0 rounded bg-[#17324d] px-1.5 py-0.2 text-[8px] font-bold uppercase tracking-wide text-[#ffc46f]">
                  Yours
                </span>
              )}
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border uppercase tracking-wide ${badgeClasses}`}
            >
              {status === "live" && (
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              )}
              {statusLabel}
            </span>
          </div>

          {/* Row 2: Title */}
          <h3 className="text-[13px] font-bold text-[#17324d] leading-snug tracking-tight group-hover:text-[#2f6f96] transition-colors line-clamp-1">
            {event.title}
          </h3>

          {/* Row 3: Venue + Distance */}
          <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#576c7f]">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="size-3 shrink-0 text-[#f4a340]" />
              <span className="truncate">{event.venue_name}</span>
            </span>
            {distanceText && (
              <span className="shrink-0 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                {distanceText.replace(" away", "")}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Compact Footer Row */}
      <div className="mt-2 pt-2 border-t border-[#f1f5f9] flex items-center justify-between gap-2 text-[10px] text-[#788898]">
        <span className="flex items-center gap-1 truncate font-medium">
          <Calendar className="size-3 shrink-0 text-[#8b98a6]" />
          <span className="truncate">{formatEventDateTime(event.start_at)}</span>
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-0.5" title="Unique views">
            <Eye className="size-3 text-[#8b98a6]" />
            {event.views_count || 0}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 ${
              event.is_interested ? "text-rose-600 font-bold" : ""
            }`}
            title="Interested"
          >
            <Heart
              className={`size-3 ${
                event.is_interested ? "fill-rose-500 text-rose-500" : "text-[#8b98a6]"
              }`}
            />
            {event.interested_count || 0}
          </span>
          <span className="inline-flex items-center gap-0.5" title="Unique shares">
            <Share2 className="size-3 text-[#8b98a6]" />
            {event.shares_count || 0}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFocusMap?.(event);
            }}
            className="ml-0.5 grid size-6 place-items-center rounded-md border border-[#dce3ea] text-[#556575] hover:bg-[#e8f2f8] hover:text-[#2f6f96] hover:border-[#2f6f96]/40 transition-colors cursor-pointer"
            title="Pin on map"
            aria-label="Pin on map"
          >
            <Navigation className="size-3" />
          </button>
        </div>
      </div>
    </article>
  );
}
