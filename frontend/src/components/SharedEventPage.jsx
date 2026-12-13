import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  MapPin,
  Share2,
} from "lucide-react";
import { eventsService } from "../services/eventsService";
import { useAuth } from "../contexts/AuthContext";
import { useRouter } from "../contexts/RouterContext";
import { formatEventRange } from "../utils/date";
import {
  getEventStatus,
  getStatusBadgeClasses,
  getStatusLabel,
} from "../utils/eventStatus";
import MapView from "./map/MapView";
import ShareEventModal from "./ShareEventModal";

export default function SharedEventPage({ eventId, onToast }) {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg("");

    eventsService
      .getEvent(eventId)
      .then((ev) => {
        if (!active) return;
        setEvent(ev);
        if (user) {
          eventsService
            .recordView(ev.id)
            .then((res) => {
              if (active && res?.views_count !== undefined) {
                setEvent((prev) =>
                  prev ? { ...prev, views_count: res.views_count } : prev
                );
              }
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(err.message || "This event is private or unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [eventId]);

  async function handleToggleInterested() {
    if (!user) {
      onToast?.("Sign in to mark yourself as interested!");
      navigate("/");
      return;
    }
    try {
      const res = await eventsService.toggleInterested(event.id);
      if (res) {
        setEvent((prev) =>
          prev
            ? {
                ...prev,
                is_interested: Boolean(res.is_interested),
                interested_count: res.interested_count,
              }
            : prev
        );
      }
    } catch {
      // ignore
    }
  }

  if (loading) {
    return (
      <div className="py-24 text-center text-xs text-[#657384]">
        <Loader2 className="size-6 animate-spin mx-auto mb-2 text-[#2f6f96]" />
        Loading event invitation...
      </div>
    );
  }

  if (errorMsg || !event) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-[#dce3ea] bg-white p-8 shadow-xs space-y-3">
          <h1 className="text-lg font-bold text-[#17324d]">
            Event Unavailable
          </h1>
          <p className="text-xs text-[#657384]">
            {errorMsg || "This event may have been removed or is private."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="rounded-xl bg-[#2f6f96] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24577a] cursor-pointer"
          >
            Explore AttendMyEvent
          </button>
        </div>
      </div>
    );
  }

  const st = getEventStatus(event);
  const directionsUrl =
    event.location?.lat !== undefined && event.location?.lng !== undefined
      ? `https://www.google.com/maps/dir/?api=1&destination=${event.location.lat},${event.location.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          event.venue_name || event.title
        )}`;

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-7 space-y-5">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#556575] hover:text-[#17324d] cursor-pointer"
      >
        <ArrowLeft className="size-3.5" />
        {user ? "Back to Live Radar Dashboard" : "Explore AttendMyEvent"}
      </button>

      <div className="overflow-hidden rounded-2xl border border-[#dce3ea] bg-white shadow-sm">
        {event.cover_image_url && (
          <div className="h-56 sm:h-72 w-full bg-[#17324d] overflow-hidden">
            <img
              src={event.cover_image_url}
              alt={event.title}
              className="size-full object-cover"
            />
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#2f6f96]">
              {event.category}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase border ${getStatusBadgeClasses(
                st
              )}`}
            >
              {getStatusLabel(event)}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17324d] tracking-tight">
            {event.title}
          </h1>

          {/* Public Metrics & Interactive Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5ecf2] bg-[#f8fafc] px-4 py-3">
            <div className="flex items-center gap-4 text-xs font-semibold text-[#556575]">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="size-4 text-[#2f6f96]" /> {event.views_count || 0} views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="size-4 text-rose-500" /> {event.interested_count || 0} interested
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Share2 className="size-4 text-[#f4a340]" /> {event.shares_count || 0} shares
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleInterested}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                  event.is_interested
                    ? "bg-rose-50 border-rose-200 text-rose-700"
                    : "bg-white border-[#dce3ea] text-[#17324d] hover:border-rose-300"
                }`}
              >
                <Heart
                  className={`size-3.5 ${
                    event.is_interested ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
                <span>{event.is_interested ? "Interested" : "I'm Interested"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#e8f2f8] px-3.5 py-2 text-xs font-semibold text-[#17324d] hover:bg-[#d5e9f5] cursor-pointer"
              >
                <Share2 className="size-3.5 text-[#2f6f96]" /> Share
              </button>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2f6f96] px-4 py-2 text-xs font-semibold text-white hover:bg-[#24577a]"
              >
                <span>Directions</span>
                <ExternalLink className="size-3.5" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-[#e5ecf2] p-4">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#657384]">
                <Calendar className="size-3.5 text-[#2f6f96]" /> When
              </p>
              <p className="mt-1 text-sm font-bold text-[#17324d]">
                {formatEventRange(event.start_at, event.end_at)}
              </p>
            </div>
            <div className="rounded-xl border border-[#e5ecf2] p-4">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase text-[#657384]">
                <MapPin className="size-3.5 text-[#f4a340]" /> Venue
              </p>
              <p className="mt-1 text-sm font-bold text-[#17324d]">{event.venue_name}</p>
              {event.address_text && (
                <p className="text-xs text-[#657384] mt-0.5">{event.address_text}</p>
              )}
            </div>
          </div>

          {event.description && (
            <div className="rounded-xl bg-[#f8fafc] border border-[#eef2f6] p-4 text-sm text-[#334155] leading-relaxed whitespace-pre-wrap">
              {event.description}
            </div>
          )}

          {event.location?.lat !== undefined && event.location?.lng !== undefined && (
            <div className="h-64 w-full rounded-xl overflow-hidden">
              <MapView
                events={[event]}
                centerCoords={event.location}
                radiusMeters={200}
                selectedEvent={event}
              />
            </div>
          )}
        </div>
      </div>

      <ShareEventModal
        event={event}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        onShared={(_id, shares) =>
          setEvent((prev) => (prev ? { ...prev, shares_count: shares } : prev))
        }
      />
    </div>
  );
}
