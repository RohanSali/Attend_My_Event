import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import {
  Crosshair,
  Crown,
  Link2,
  Loader2,
  Lock,
  MapPin,
  MapPinPlus,
  Radar,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  CATEGORIES,
  formatRadiusLabel,
  getProRadiusOptions,
} from "../constants/events";
import { eventsService } from "../services/eventsService";
import { geocodeService } from "../services/geocodeService";
import { sortEventsByProximity } from "../utils/distance";
import { isExpiredAfter3Hours } from "../utils/eventStatus";
import {
  getUnlockedSharedEventIds,
  removeUnlockedSharedEvent,
} from "../utils/sharedEventAccess";
import { useAuth } from "../contexts/AuthContext";
import { useAppConfig } from "../contexts/AppConfigContext";
import { useRouter } from "../contexts/RouterContext";
import MapView from "./map/MapView";
import EventCard from "./EventCard";
import EventDetailsModal from "./EventDetailsModal";
import ShareEventModal from "./ShareEventModal";
import UpgradePlanModal from "./UpgradePlanModal";

export default function DashboardPage({
  userCoords,
  isExactLocation,
  onToast,
}) {
  const { user, isPro } = useAuth();
  const config = useAppConfig();
  const { navigate } = useRouter();

  const freeRadiusMeters = config.free_tier_radius_meters;
  const proRadiusMeters = config.pro_tier_radius_meters;
  const proRadiusOptions = useMemo(
    () => getProRadiusOptions(proRadiusMeters),
    [proRadiusMeters]
  );

  // Paid users can search OR directly pin an area on the main map & toggle 1/3, 2/3, max radius
  const [selectedRadius, setSelectedRadius] = useState(
    isPro ? proRadiusMeters : freeRadiusMeters
  );
  const [customCenter, setCustomCenter] = useState(null);
  const [isAreaPinMode, setIsAreaPinMode] = useState(false);
  const [areaSearchQuery, setAreaSearchQuery] = useState("");
  const [areaSuggestions, setAreaSuggestions] = useState([]);
  const [searchingArea, setSearchingArea] = useState(false);
  const [showAreaDropdown, setShowAreaDropdown] = useState(false);

  const [events, setEvents] = useState([]);
  const [sharedEvents, setSharedEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All categories");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailsModalEvent, setDetailsModalEvent] = useState(null);
  const [shareModalEvent, setShareModalEvent] = useState(null);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const areaDropdownRef = useRef(null);

  // Sync radius whenever subscription tier or env config updates
  useEffect(() => {
    if (isPro) {
      setSelectedRadius(proRadiusMeters);
    } else {
      setSelectedRadius(freeRadiusMeters);
      setCustomCenter(null);
      setIsAreaPinMode(false);
      setAreaSearchQuery("");
    }
  }, [isPro, freeRadiusMeters, proRadiusMeters]);

  const activeCenter = isPro && customCenter ? customCenter : userCoords;
  const activeRadius = isPro
    ? Math.min(selectedRadius, proRadiusMeters)
    : freeRadiusMeters;

  // Periodic 60s ticker so ended events disappear automatically after grace hours
  useEffect(() => {
    const interval = setInterval(() => {
      setNowTick(Date.now());
    }, 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Deselect highlighted event when clicking outside cards, map markers/popups, or modals
  useEffect(() => {
    if (!selectedEvent) return;
    function handleDocumentClick(e) {
      if (detailsModalEvent || shareModalEvent || upgradeModalOpen) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest("[data-event-card]") ||
        target.closest(".leaflet-marker-icon") ||
        target.closest(".leaflet-popup") ||
        target.closest(".leaflet-control")
      ) {
        return;
      }
      setSelectedEvent(null);
    }
    document.addEventListener("mousedown", handleDocumentClick);
    return () => document.removeEventListener("mousedown", handleDocumentClick);
  }, [selectedEvent, detailsModalEvent, shareModalEvent, upgradeModalOpen]);

  // Close Pro area dropdown on outside click
  useEffect(() => {
    function handleOutside(e) {
      if (areaDropdownRef.current && !areaDropdownRef.current.contains(e.target)) {
        setShowAreaDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  // Debounced location search for Pro users
  useEffect(() => {
    if (!isPro) return;
    const q = areaSearchQuery.trim();
    if (q.length < 2) {
      setAreaSuggestions([]);
      return;
    }
    let cancelled = false;
    setSearchingArea(true);
    const timer = setTimeout(async () => {
      const res = await geocodeService.search(q, userCoords);
      if (!cancelled) {
        setAreaSuggestions(res || []);
        setSearchingArea(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [areaSearchQuery, isPro, userCoords]);

  // Fetch events within active radius (backend always includes the user's own hosted events even on Free tier)
  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const data = await eventsService.getEvents({
        lat: activeCenter?.lat,
        lng: activeCenter?.lng,
        radiusM: activeRadius,
      });
      setEvents(data || []);
    } catch (err) {
      setLoadError(err.message || "Failed to load nearby events.");
    } finally {
      setIsLoading(false);
    }
  }, [activeCenter?.lat, activeCenter?.lng, activeRadius]);

  useEffect(() => {
    loadEvents();
    function handleEventCreated() {
      loadEvents();
    }
    window.addEventListener("event-created", handleEventCreated);
    return () => window.removeEventListener("event-created", handleEventCreated);
  }, [loadEvents]);

  // Load any events opened via direct shared links during this session (accessible even outside radius / Free tier)
  useEffect(() => {
    const ids = getUnlockedSharedEventIds();
    if (!ids.length) {
      setSharedEvents([]);
      return;
    }
    let active = true;
    Promise.all(
      ids.map((id) =>
        eventsService.getEvent(id).catch(() => {
          removeUnlockedSharedEvent(id);
          return null;
        })
      )
    ).then((results) => {
      if (active) {
        setSharedEvents(results.filter(Boolean));
      }
    });
    return () => {
      active = false;
    };
  }, [user?.uid]);

  const handleEventPatchLocal = useCallback((eventId, patch) => {
    setEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
    );
    setSharedEvents((prev) =>
      prev.map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
    );
    setDetailsModalEvent((prev) =>
      prev && prev.id === eventId ? { ...prev, ...patch } : prev
    );
    setSelectedEvent((prev) =>
      prev && prev.id === eventId ? { ...prev, ...patch } : prev
    );
  }, []);

  // Direct Pin-the-Area on main map for Pro users
  const handlePinSearchArea = useCallback(
    async ({ lat, lng }) => {
      const coordLabel = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setCustomCenter({ lat, lng, label: coordLabel });
      setAreaSearchQuery(coordLabel);
      setIsAreaPinMode(false);
      setShowAreaDropdown(false);
      onToast?.("Discovery radar moved to pinned spot on map.");

      const reversed = await geocodeService.reverse(lat, lng);
      if (reversed?.name) {
        setCustomCenter((prev) =>
          prev && prev.lat === lat && prev.lng === lng
            ? { ...prev, label: reversed.name }
            : prev
        );
        setAreaSearchQuery(reversed.name);
      }
    },
    [onToast]
  );

  // Filter: auto-remove ended events after configured grace hours, apply search/category, sort by proximity
  const visibleEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = events.filter((ev) => {
      if (isExpiredAfter3Hours(ev, nowTick, config.ended_event_grace_hours)) {
        return false;
      }

      const matchCat = category === "All categories" || ev.category === category;
      const matchSearch =
        !q ||
        `${ev.title} ${ev.category} ${ev.venue_name} ${ev.address_text || ""} ${ev.description || ""}`
          .toLowerCase()
          .includes(q);
      return matchCat && matchSearch;
    });

    return sortEventsByProximity(filtered, activeCenter);
  }, [events, search, category, activeCenter, nowTick, config.ended_event_grace_hours]);

  // Shared-link events that are outside the current nearby list (remain viewable even for Free users)
  const outOfRangeSharedEvents = useMemo(() => {
    const nearbyIds = new Set(events.map((e) => e.id));
    return sharedEvents.filter((ev) => !nearbyIds.has(ev.id));
  }, [sharedEvents, events]);

  const radiusLabel = formatRadiusLabel(activeRadius);
  const freeRadiusLabel = formatRadiusLabel(freeRadiusMeters);
  const proRadiusLabel = formatRadiusLabel(proRadiusMeters);

  return (
    <div className="w-full px-3 sm:px-5 lg:px-6 py-3.5 space-y-3">
      {/* Compact Top Control Bar */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-2.5 rounded-xl border border-[#dce3ea] bg-white px-3 py-2.5 shadow-2xs">
        {/* Left: Event Search + Category + Refresh */}
        <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2">
          <label className="flex h-9 flex-1 min-w-[200px] items-center gap-2 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-3 text-[#718094] focus-within:bg-white focus-within:border-[#2f6f96] focus-within:ring-2 focus-within:ring-[#2f6f96]/15">
            <Search className="size-3.5 shrink-0" />
            <input
              type="search"
              placeholder="Filter nearby events by name, venue, vibe..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-xs text-[#17324d] outline-none placeholder:text-[#8b98a6]"
            />
          </label>

          <div className="relative flex items-center">
            <SlidersHorizontal className="pointer-events-none absolute left-2.5 size-3.5 text-[#657384]" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
              className="h-9 rounded-lg border border-[#dce3ea] bg-[#f8fafc] pl-8 pr-7 text-xs font-medium text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none cursor-pointer"
            >
              <option>All categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={loadEvents}
            disabled={isLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#dce3ea] bg-white px-3 text-xs font-semibold text-[#556575] hover:bg-[#f3f8fb] hover:text-[#17324d] transition-colors cursor-pointer shrink-0"
            title="Refresh events"
          >
            <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin text-[#2f6f96]" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>

        {/* Right: Subscription Radar Controls (Area Search, Pin Area on Map & 1/3 - 2/3 - Max Radius) */}
        <div className="flex flex-wrap items-center gap-2 border-t xl:border-t-0 xl:border-l border-[#eef2f6] pt-2 xl:pt-0 xl:pl-3">
          {isPro ? (
            <>
              {/* Explore Another Area Search Input */}
              <div className="relative flex-1 sm:flex-none sm:w-52" ref={areaDropdownRef}>
                <MapPin className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#f4a340]" />
                <input
                  type="text"
                  placeholder={customCenter ? customCenter.label : "Explore another area..."}
                  value={areaSearchQuery}
                  onFocus={() => setShowAreaDropdown(true)}
                  onChange={(e) => {
                    setAreaSearchQuery(e.target.value);
                    setShowAreaDropdown(true);
                  }}
                  className="w-full h-9 pl-8 pr-7 text-xs rounded-lg border border-[#dce3ea] bg-[#f8fafc] text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none"
                />
                {searchingArea ? (
                  <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 size-3.5 animate-spin text-[#2f6f96]" />
                ) : customCenter ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomCenter(null);
                      setAreaSearchQuery("");
                      setIsAreaPinMode(false);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#657384] hover:text-[#17324d] cursor-pointer"
                    title="Return to my live location"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}

                {showAreaDropdown && areaSuggestions.length > 0 && (
                  <ul className="no-scrollbar absolute right-0 left-0 top-10 z-30 max-h-52 overflow-y-auto rounded-xl border border-[#dce3ea] bg-white shadow-xl divide-y divide-[#f1f5f9]">
                    {areaSuggestions.map((place) => (
                      <li key={place.place_id}>
                        <button
                          type="button"
                          onClick={() => {
                            setCustomCenter({
                              lat: place.lat,
                              lng: place.lng,
                              label: place.name,
                            });
                            setAreaSearchQuery(place.name);
                            setShowAreaDropdown(false);
                            setIsAreaPinMode(false);
                          }}
                          className="w-full flex items-start gap-2 px-3 py-2 text-left hover:bg-[#f3f8fb] cursor-pointer"
                        >
                          <MapPin className="size-3.5 shrink-0 text-[#2f6f96] mt-0.5" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#17324d] truncate">
                              {place.name}
                            </p>
                            <p className="text-[10px] text-[#657384] truncate">
                              {place.address}
                            </p>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Direct Pin-the-Area Toggle Button on Main Map */}
              <button
                type="button"
                onClick={() => {
                  setIsAreaPinMode((prev) => !prev);
                  setShowAreaDropdown(false);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                  isAreaPinMode
                    ? "border-[#f4a340] bg-[#17324d] text-[#ffc46f] shadow-xs"
                    : "border-[#dce3ea] bg-white text-[#17324d] hover:border-[#2f6f96] hover:bg-[#e8f2f8]"
                }`}
                title="Click directly on the main map to choose a new discovery area"
              >
                <MapPinPlus className="size-3.5" />
                <span>{isAreaPinMode ? "Cancel Pin" : "Pin Area"}</span>
              </button>

              {/* Dynamic 1/3, 2/3, and Max Radius Options (floored down to nearest 10) */}
              <div
                className="inline-flex items-center rounded-lg border border-[#dce3ea] bg-[#f8fafc] p-0.5"
                role="group"
                aria-label="Discovery radius options"
              >
                {proRadiusOptions.map((rad) => {
                  const active = activeRadius === rad;
                  return (
                    <button
                      key={rad}
                      type="button"
                      onClick={() => setSelectedRadius(rad)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-[#2f6f96] text-white shadow-2xs"
                          : "text-[#556575] hover:text-[#17324d]"
                      }`}
                    >
                      {formatRadiusLabel(rad)}
                    </button>
                  );
                })}
              </div>

              {customCenter && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomCenter(null);
                    setAreaSearchQuery("");
                    setIsAreaPinMode(false);
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#dce3ea] bg-white px-2.5 text-[11px] font-semibold text-[#2f6f96] hover:bg-[#e8f2f8] cursor-pointer"
                  title="Reset radar to my GPS location"
                >
                  <Crosshair className="size-3.5" />
                  <span className="hidden sm:inline">My GPS</span>
                </button>
              )}
            </>
          ) : (
            /* Free Tier: Strictly configured free radius & locked area switch */
            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce3ea] bg-[#f8fafc] px-2.5 h-9 text-[11px] font-semibold text-[#556575]">
                <Radar className="size-3.5 text-[#2f6f96]" />
                <span>Radar: {freeRadiusLabel}</span>
              </span>

              <button
                type="button"
                onClick={() => setUpgradeModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#f4a340]/60 bg-[#fff8ec] px-3 text-[11px] font-bold text-[#9c5a09] hover:bg-[#fff0d4] transition-colors cursor-pointer"
                title={`Upgrade to Pro for ${proRadiusLabel} radar and exploring any area`}
              >
                <Lock className="size-3" />
                <span>Explore {proRadiusLabel} & Any Area</span>
                <span className="rounded-full bg-[#17324d] px-1.5 py-0.5 text-[9px] text-[#ffc46f]">
                  ₹{config.pro_offer_price_inr} Pro
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Location Fallback Notice */}
      {!isExactLocation && !customCenter && (
        <div className="rounded-xl border border-[#c8dfed] bg-[#e8f2f8]/70 px-3.5 py-2 text-[11px] font-medium text-[#24577a] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <MapPin className="size-3.5 shrink-0" />
            Showing events within {radiusLabel} of default location (plus any events you host).
            Allow browser location access for exact GPS proximity.
          </span>
        </div>
      )}

      {/* MAIN SIDE-BY-SIDE SPLIT: Expanded Map (8/9 cols) + Narrow Events Sidebar (4/3 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <section
          className="lg:col-span-8 xl:col-span-9 flex flex-col rounded-2xl bg-white border border-[#dce3ea] p-2.5 shadow-2xs"
          aria-label="Live event discovery map"
        >
          <div className="flex items-center justify-between px-1.5 pb-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-sm font-bold text-[#17324d] tracking-tight shrink-0">
                Live Map Discovery
              </h2>
              <span className="rounded-full bg-[#e8f2f8] px-2 py-0.5 text-[10px] font-bold text-[#24577a] shrink-0">
                {radiusLabel} radius
              </span>
              {customCenter && (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-[#fff3df] px-2 py-0.5 text-[10px] font-semibold text-[#9c5a09] truncate max-w-[200px]">
                  <MapPin className="size-2.5 shrink-0" />
                  <span className="truncate">{customCenter.label}</span>
                </span>
              )}
            </div>
            <span className="text-[11px] font-semibold text-[#657384] shrink-0">
              {visibleEvents.length} {visibleEvents.length === 1 ? "event" : "events"} visible
            </span>
          </div>

          <div className="h-[460px] sm:h-[540px] lg:h-[calc(100vh-195px)] lg:min-h-[540px] w-full">
            <MapView
              events={visibleEvents}
              centerCoords={activeCenter}
              userCoords={userCoords}
              hasCustomCenter={Boolean(isPro && customCenter)}
              radiusMeters={activeRadius}
              selectedEvent={selectedEvent}
              onClearSelection={() => setSelectedEvent(null)}
              isAreaPinMode={isPro && isAreaPinMode}
              onPinSearchArea={handlePinSearchArea}
              onCancelAreaPin={() => setIsAreaPinMode(false)}
              nowTick={nowTick}
              onSelectEvent={(ev, opts) => {
                setSelectedEvent(ev);
                if (opts?.openModal) {
                  setDetailsModalEvent(ev);
                }
              }}
            />
          </div>
        </section>

        {/* RIGHT: NARROW COMPACT NEARBY EVENTS SIDEBAR */}
        <aside
          className="lg:col-span-4 xl:col-span-3 flex flex-col rounded-2xl bg-white border border-[#dce3ea] p-3 shadow-2xs lg:h-[calc(100vh-150px)] lg:min-h-[585px]"
          aria-label="Nearby events sidebar"
        >
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#eef2f6]">
            <div>
              <p className="text-[9px] font-bold tracking-[1.2px] text-[#778595] uppercase">
                WITHIN {radiusLabel.toUpperCase()}
              </p>
              <h2 className="text-sm font-bold text-[#17324d] tracking-tight">
                Nearby Events
              </h2>
            </div>
            <span className="rounded-full bg-[#e8f2f8] px-2 py-0.5 text-[11px] font-bold text-[#2f6f96]">
              {visibleEvents.length}
            </span>
          </div>

          <div className="no-scrollbar flex-1 space-y-2.5 overflow-y-auto pr-0.5 max-h-[480px] lg:max-h-none">
            {outOfRangeSharedEvents.length > 0 && (
              <div className="rounded-xl border border-[#c8dfed] bg-[#f4f9fc] p-2.5 space-y-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#24577a]">
                    <Link2 className="size-3 text-[#2f6f96]" />
                    Opened via Shared Link
                  </span>
                  <span className="text-[10px] font-semibold text-[#556575]">
                    {outOfRangeSharedEvents.length}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {outOfRangeSharedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#dce3ea] bg-white px-2.5 py-2 hover:border-[#2f6f96] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setDetailsModalEvent(ev)}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <p className="truncate text-xs font-bold text-[#17324d]">
                          {ev.title}
                        </p>
                        <p className="truncate text-[10px] text-[#657384]">
                          {ev.venue_name} · Outside radar
                        </p>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/event/${ev.id}`)}
                          className="rounded-md bg-[#e8f2f8] px-2 py-1 text-[10px] font-semibold text-[#24577a] hover:bg-[#d5e9f5] cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            removeUnlockedSharedEvent(ev.id);
                            setSharedEvents((prev) =>
                              prev.filter((item) => item.id !== ev.id)
                            );
                          }}
                          className="rounded-md p-1 text-[#8b98a6] hover:bg-[#f1f5f9] hover:text-[#17324d] cursor-pointer"
                          title="Dismiss from list"
                          aria-label="Dismiss shared event"
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {isLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-xl border border-[#eef2f6] bg-[#f8fafc] p-3 space-y-2"
                  >
                    <div className="flex justify-between">
                      <div className="h-2.5 w-16 rounded bg-[#e2e8f0]" />
                      <div className="h-3.5 w-12 rounded-full bg-[#e2e8f0]" />
                    </div>
                    <div className="h-3.5 w-3/4 rounded bg-[#e2e8f0]" />
                    <div className="h-2.5 w-1/2 rounded bg-[#e2e8f0]" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs text-rose-700">
                <p className="font-semibold mb-1">Could not load events</p>
                <p className="text-[11px] opacity-90">{loadError}</p>
                <button
                  type="button"
                  onClick={loadEvents}
                  className="mt-2.5 text-xs font-bold text-[#2f6f96] underline cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : visibleEvents.length > 0 ? (
              visibleEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  isSelected={selectedEvent?.id === ev.id}
                  isOwnEvent={Boolean(user?.uid && ev.host_uid === user.uid)}
                  referenceCoords={activeCenter}
                  nowTick={nowTick}
                  onSelect={(selected) => {
                    setSelectedEvent(selected);
                    setDetailsModalEvent(selected);
                  }}
                  onFocusMap={(selected) => {
                    setSelectedEvent(selected);
                  }}
                />
              ))
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd5df] bg-[#f8fafc] px-4 py-10 text-center">
                <span className="grid size-10 place-items-center rounded-xl bg-[#e8f2f8] text-[#2f6f96] mb-3">
                  <Radar className="size-5" />
                </span>
                <h4 className="text-xs font-bold text-[#17324d] mb-1">
                  No events within {radiusLabel}
                </h4>
                <p className="text-[11px] text-[#657384] leading-relaxed mb-3">
                  {search || category !== "All categories"
                    ? "Try clearing your search or category filter."
                    : !isPro
                    ? `Your Free radar covers ${freeRadiusLabel}. Upgrade to Pro (₹${config.pro_offer_price_inr} Launch Offer) to scan ${proRadiusLabel} & explore any area!`
                    : `Try switching to ${proRadiusLabel}, searching a place, or clicking Pin Area to drop your radar on the map.`}
                </p>
                {!isPro && !search && category === "All categories" && (
                  <button
                    type="button"
                    onClick={() => setUpgradeModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2f6f96] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#24577a] transition-colors cursor-pointer"
                  >
                    <Crown className="size-3.5 text-[#ffc46f]" />
                    <span>
                      Unlock {proRadiusLabel} for ₹{config.pro_offer_price_inr}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Event Details Modal */}
      {detailsModalEvent && (
        <EventDetailsModal
          event={detailsModalEvent}
          userCoords={activeCenter}
          onClose={() => setDetailsModalEvent(null)}
          onFocusMap={(ev) => setSelectedEvent(ev)}
          onOpenShare={(ev) => setShareModalEvent(ev)}
          onEventUpdated={handleEventPatchLocal}
          onEventDeleted={(deletedId) => {
            setEvents((prev) => prev.filter((e) => e.id !== deletedId));
            setSharedEvents((prev) => prev.filter((e) => e.id !== deletedId));
            removeUnlockedSharedEvent(deletedId);
            setSelectedEvent((prev) => (prev?.id === deletedId ? null : prev));
            setDetailsModalEvent(null);
            onToast?.("Event and its banner image have been deleted.");
          }}
        />
      )}

      {/* Share Card Modal */}
      {shareModalEvent && (
        <ShareEventModal
          event={shareModalEvent}
          isOpen={Boolean(shareModalEvent)}
          onClose={() => setShareModalEvent(null)}
          onShared={(eventId, newShares) =>
            handleEventPatchLocal(eventId, { shares_count: newShares })
          }
        />
      )}

      {/* Upgrade Plan Comparison Window */}
      <UpgradePlanModal
        isOpen={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        onUpgraded={() => {
          onToast?.(
            `Pro Plan activated at ₹${config.pro_offer_price_inr}! Your radar is now expanded to ${proRadiusLabel}.`
          );
        }}
      />
    </div>
  );
}
