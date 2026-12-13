import { useEffect, useRef } from "react";
import L from "leaflet";
import { Crosshair, MapPin, X } from "lucide-react";
import {
  getCategoryIconSvg,
  getEventStatus,
  getStatusLabel,
  getStatusMarkerTheme,
} from "../../utils/eventStatus";
import { formatEventDateTime } from "../../utils/date";

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function zoomForRadius(radiusMeters) {
  if (radiusMeters <= 250) return 16;
  if (radiusMeters <= 550) return 15;
  if (radiusMeters <= 1200) return 14;
  if (radiusMeters <= 3000) return 13;
  return 12;
}

export default function MapView({
  events = [],
  centerCoords,
  userCoords,
  hasCustomCenter = false,
  radiusMeters = 200,
  clusterDiameterMeters = 20,
  selectedEvent,
  onSelectEvent,
  onClearSelection,
  isPickerMode = false,
  pickerLocation,
  onPickLocation,
  isAreaPinMode = false,
  onPinSearchArea,
  onCancelAreaPin,
  nowTick = 0,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const pinnedAreaMarkerRef = useRef(null);
  const radiusCircleRef = useRef(null);
  const pickerMarkerRef = useRef(null);
  const pickerZoneCircleRef = useRef(null);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initLat =
      (isPickerMode ? pickerLocation?.lat : centerCoords?.lat) ??
      userCoords?.lat ??
      18.5204;
    const initLng =
      (isPickerMode ? pickerLocation?.lng : centerCoords?.lng) ??
      userCoords?.lng ??
      73.8567;

    const map = L.map(mapContainerRef.current, {
      center: [initLat, initLng],
      zoom: isPickerMode ? 16 : zoomForRadius(radiusMeters),
      zoomControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    L.control.zoom({ position: "topright" }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Map click handler for Picker Mode (Host Event) AND Main Map Area-Pin Mode (Pro Explore)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    function handleMapClick(e) {
      if (isPickerMode && onPickLocation) {
        onPickLocation({ lat: e.latlng.lat, lng: e.latlng.lng });
      } else if (isAreaPinMode && onPinSearchArea) {
        onPinSearchArea({ lat: e.latlng.lat, lng: e.latlng.lng });
      } else if (onClearSelection) {
        onClearSelection();
      }
    }

    map.on("click", handleMapClick);
    return () => {
      map.off("click", handleMapClick);
    };
  }, [isPickerMode, onPickLocation, isAreaPinMode, onPinSearchArea, onClearSelection]);

  // Toggle crosshair cursor cleanly during pin modes
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;
    container.style.cursor = isAreaPinMode || isPickerMode ? "crosshair" : "";
  }, [isAreaPinMode, isPickerMode]);

  // Update Active Radar Center, Pinned Area Target Marker & Radius Ring (Discovery Mode)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || isPickerMode) return;
    const activeCenter = centerCoords || userCoords;
    if (activeCenter?.lat == null || activeCenter?.lng == null) return;

    if (radiusCircleRef.current) {
      radiusCircleRef.current.remove();
    }
    if (pinnedAreaMarkerRef.current) {
      pinnedAreaMarkerRef.current.remove();
      pinnedAreaMarkerRef.current = null;
    }

    const isWide = radiusMeters > 250;
    radiusCircleRef.current = L.circle([activeCenter.lat, activeCenter.lng], {
      radius: radiusMeters,
      color: hasCustomCenter ? "#d97706" : isWide ? "#2f6f96" : "#17324d",
      weight: 2,
      dashArray: isWide ? "8 6" : "5 5",
      fillColor: hasCustomCenter ? "#f4a340" : isWide ? "#2f6f96" : "#24577a",
      fillOpacity: 0.09,
      interactive: false,
    }).addTo(map);

    if (hasCustomCenter) {
      const areaPinIcon = L.divIcon({
        className: "pinned-area-center-pin",
        html: `
          <div style="
            width: 30px;
            height: 30px;
            border-radius: 50% 50% 50% 4px;
            transform: rotate(-45deg);
            background: linear-gradient(135deg, #f4a340 0%, #d97706 100%);
            border: 2.5px solid #ffffff;
            box-shadow: 0 4px 12px rgba(23, 50, 77, 0.35);
            display: flex;
            align-items: center;
            justify-content: center;
          ">
            <div style="transform: rotate(45deg); color: #17324d; display:flex;">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg>
            </div>
          </div>
        `,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
      });

      pinnedAreaMarkerRef.current = L.marker([activeCenter.lat, activeCenter.lng], {
        icon: areaPinIcon,
        zIndexOffset: 950,
      })
        .addTo(map)
        .bindTooltip(`Pinned radar: ${escapeHtml(activeCenter.label || "Selected area")}`, {
          direction: "top",
          offset: [0, -28],
        });
    }

    map.flyTo([activeCenter.lat, activeCenter.lng], zoomForRadius(radiusMeters), {
      duration: 0.75,
    });
  }, [centerCoords, userCoords, hasCustomCenter, radiusMeters, isPickerMode]);

  // Render live user blue GPS dot
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || userCoords?.lat == null || userCoords?.lng == null) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
    }

    const userIcon = L.divIcon({
      className: "user-loc-pin",
      html: `
        <div style="
          width: 16px;
          height: 16px;
          background: #2563eb;
          border: 3px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 0 0 5px rgba(37, 99, 235, 0.28);
        "></div>
      `,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    userMarkerRef.current = L.marker([userCoords.lat, userCoords.lng], {
      icon: userIcon,
      zIndexOffset: 900,
    })
      .addTo(map)
      .bindTooltip("Your live location", { direction: "top", offset: [0, -10] });
  }, [userCoords]);

  // Render Picker Mode Pin + cluster diameter zone circle (Host Event modal)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isPickerMode) {
      if (pickerMarkerRef.current) pickerMarkerRef.current.remove();
      if (pickerZoneCircleRef.current) pickerZoneCircleRef.current.remove();
      return;
    }

    if (pickerMarkerRef.current) pickerMarkerRef.current.remove();
    if (pickerZoneCircleRef.current) pickerZoneCircleRef.current.remove();

    if (pickerLocation?.lat !== undefined && pickerLocation?.lng !== undefined) {
      const pickerIcon = L.divIcon({
        className: "picker-pin",
        html: `
          <div style="
            position: relative;
            width: 34px;
            height: 42px;
            display: flex;
            align-items: flex-start;
            justify-content: center;
          ">
            <div style="
              width: 32px;
              height: 32px;
              border-radius: 50% 50% 50% 4px;
              transform: rotate(-45deg);
              background: linear-gradient(135deg, #f4a340 0%, #d97706 100%);
              border: 2.5px solid #ffffff;
              box-shadow: 0 6px 14px rgba(23, 50, 77, 0.35);
              display: flex;
              align-items: center;
              justify-content: center;
            ">
              <div style="transform: rotate(45deg); color: #17324d;">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 21.7C17.3 17 20 13 20 10a8 8 0 1 0-16 0c0 3 2.7 7 8 11.7z"/></svg>
              </div>
            </div>
          </div>
        `,
        iconSize: [34, 42],
        iconAnchor: [17, 38],
      });

      pickerMarkerRef.current = L.marker([pickerLocation.lat, pickerLocation.lng], {
        icon: pickerIcon,
        draggable: true,
        zIndexOffset: 1000,
      })
        .addTo(map)
        .on("dragend", (e) => {
          const latlng = e.target.getLatLng();
          onPickLocation?.({ lat: latlng.lat, lng: latlng.lng });
        });

      pickerZoneCircleRef.current = L.circle([pickerLocation.lat, pickerLocation.lng], {
        radius: Math.max(1, clusterDiameterMeters / 2),
        color: "#f4a340",
        weight: 1.5,
        dashArray: "4 4",
        fillColor: "#f4a340",
        fillOpacity: 0.16,
        interactive: false,
      }).addTo(map);

      map.flyTo([pickerLocation.lat, pickerLocation.lng], Math.max(map.getZoom(), 16), {
        duration: 0.6,
      });
    }
  }, [isPickerMode, pickerLocation, onPickLocation, clusterDiameterMeters]);

  // Render Catchy Category + Status Event Markers (Discovery Mode)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || isPickerMode) return;

    layer.clearLayers();
    const nowMs = Date.now();

    events.forEach((event) => {
      const lat = event.location?.lat;
      const lng = event.location?.lng;
      if (lat === undefined || lng === undefined) return;

      const status = getEventStatus(event, nowMs);
      const theme = getStatusMarkerTheme(status);
      const label = getStatusLabel(event, nowMs);
      const categorySvg = getCategoryIconSvg(event.category);
      const isSelected = selectedEvent?.id === event.id;
      const isProHost = event.host_tier === "paid";

      const pinSize = isSelected ? 40 : 34;

      const pulseMarkup = theme.pulse
        ? `<span class="ame-pin-pulse-ring" style="background: ${theme.pulse};"></span>`
        : "";

      const proStarMarkup = isProHost
        ? `<span style="
            position: absolute;
            top: -4px;
            right: -4px;
            width: 14px;
            height: 14px;
            border-radius: 9999px;
            background: #f4a340;
            border: 1.5px solid #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #17324d;
            font-size: 8px;
            font-weight: 900;
            box-shadow: 0 2px 4px rgba(0,0,0,0.25);
          ">★</span>`
        : "";

      const livePillMarkup =
        status === "live"
          ? `<span style="
              margin-top: 2px;
              background: #059669;
              color: #ffffff;
              font-size: 8px;
              font-weight: 800;
              letter-spacing: 0.6px;
              padding: 1px 5px;
              border-radius: 9999px;
              border: 1px solid #ffffff;
              box-shadow: 0 2px 5px rgba(0,0,0,0.22);
            ">LIVE</span>`
          : "";

      const markerHtml = `
        <div class="ame-marker-wrapper">
          <div style="position: relative; width: ${pinSize}px; height: ${pinSize}px;">
            ${pulseMarkup}
            <div style="
              position: relative;
              width: ${pinSize}px;
              height: ${pinSize}px;
              border-radius: 50% 50% 50% 6px;
              transform: rotate(-45deg);
              background: ${theme.bg};
              border: ${isSelected ? "3px solid #f4a340" : "2.5px solid #ffffff"};
              box-shadow: ${
                isSelected
                  ? "0 0 0 5px rgba(244, 163, 64, 0.32), 0 8px 18px rgba(23,50,77,0.38)"
                  : "0 5px 12px rgba(23, 50, 77, 0.28)"
              };
              display: flex;
              align-items: center;
              justify-content: center;
              color: #ffffff;
            ">
              <div style="transform: rotate(45deg); display: flex; align-items: center; justify-content: center;">
                ${categorySvg}
              </div>
            </div>
            ${proStarMarkup}
          </div>
          ${livePillMarkup}
        </div>
      `;

      const icon = L.divIcon({
        className: "ame-leaflet-marker",
        html: markerHtml,
        iconSize: [pinSize + 10, pinSize + (status === "live" ? 18 : 6)],
        iconAnchor: [(pinSize + 10) / 2, pinSize],
      });

      const marker = L.marker([lat, lng], {
        icon,
        zIndexOffset: isSelected ? 800 : status === "live" ? 600 : 300,
      })
        .addTo(layer)
        .on("click", (e) => {
          if (isAreaPinMode && onPinSearchArea) {
            onPinSearchArea({ lat: e.latlng.lat, lng: e.latlng.lng });
            return;
          }
          onSelectEvent?.(event, { openModal: true });
        });

      const bannerSnippet = event.cover_image_url
        ? `<div style="height: 82px; width: 100%; overflow: hidden; background: #17324d;">
             <img src="${escapeHtml(event.cover_image_url)}" alt="" style="width:100%;height:100%;object-fit:cover;" />
           </div>`
        : "";

      const popupHtml = `
        <div style="width: 230px; font-family: Inter, sans-serif;">
          ${bannerSnippet}
          <div style="padding: 10px 12px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
              <span style="font-size:10px;font-weight:700;color:#2f6f96;text-transform:uppercase;">${escapeHtml(event.category || "Event")}</span>
              <span style="font-size:9px;font-weight:700;padding:2px 7px;border-radius:9999px;background:#eef2f6;color:#17324d;">${escapeHtml(label)}</span>
            </div>
            <h4 style="font-size:13px;font-weight:700;color:#17324d;margin:0 0 4px 0;line-height:1.3;">${escapeHtml(event.title)}</h4>
            <p style="font-size:11px;color:#576c7f;margin:0 0 3px 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(event.venue_name)}</p>
            <p style="font-size:10px;color:#8996a3;margin:0 0 8px 0;">${escapeHtml(formatEventDateTime(event.start_at))}</p>
            <div style="display:flex;align-items:center;justify-content:space-between;border-top:1px solid #eef2f6;padding-top:6px;font-size:10px;color:#657384;font-weight:600;">
              <span>${event.views_count || 0} views · ${event.interested_count || 0} interested</span>
              <span style="color:#2f6f96;">Details →</span>
            </div>
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml, { closeButton: false, offset: [0, -28] });

      if (isSelected && !isAreaPinMode) {
        marker.openPopup();
      }
    });
  }, [events, selectedEvent, onSelectEvent, isPickerMode, isAreaPinMode, onPinSearchArea, nowTick]);

  // Smooth pan to selected event (or close popup when deselected)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || isPickerMode || isAreaPinMode) return;

    if (!selectedEvent) {
      map.closePopup();
      return;
    }

    if (
      selectedEvent.location?.lat === undefined ||
      selectedEvent.location?.lng === undefined
    )
      return;

    map.flyTo([selectedEvent.location.lat, selectedEvent.location.lng], 16, {
      duration: 0.9,
    });
  }, [selectedEvent, isPickerMode, isAreaPinMode]);

  function handleLocateMe() {
    const map = mapInstanceRef.current;
    const target = userCoords || centerCoords;
    if (!map || target?.lat == null || target?.lng == null) return;
    map.flyTo([target.lat, target.lng], zoomForRadius(radiusMeters), { duration: 0.8 });
  }

  return (
    <div
      className={`relative w-full h-full min-h-[300px] rounded-xl overflow-hidden border bg-[#e8edf2] transition-all ${
        isAreaPinMode
          ? "border-[#f4a340] ring-2 ring-[#f4a340]/40"
          : "border-[#dce3ea]"
      }`}
    >
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Floating Banner when Pro User is in "Pin the Area" Mode */}
      {isAreaPinMode && !isPickerMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 rounded-full bg-[#17324d] px-4 py-2 text-xs font-semibold text-white shadow-xl border border-[#f4a340]/60 whitespace-nowrap">
          <MapPin className="size-3.5 text-[#ffc46f] shrink-0 animate-bounce" />
          <span>Click anywhere on the map to pin your discovery area</span>
          <button
            type="button"
            onClick={onCancelAreaPin}
            className="ml-1 grid size-5 place-items-center rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Cancel pinning"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      {/* Locate Me Control */}
      {(userCoords || centerCoords) && (
        <div className="absolute bottom-4 right-3 z-20 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            className="grid size-9 place-items-center rounded-xl bg-white text-[#17324d] shadow-md hover:bg-[#e8f2f8] hover:text-[#2f6f96] transition-colors border border-[#dce3ea] cursor-pointer"
            title="Center on my location"
            aria-label="Center on my location"
          >
            <Crosshair className="size-4" />
          </button>
        </div>
      )}

      {/* Compact Legend (Bottom-Left, Discovery Mode only) */}
      {!isPickerMode && (
        <div className="absolute bottom-3 left-3 z-20 hidden sm:flex items-center gap-3 rounded-xl bg-white/95 backdrop-blur-xs px-3 py-1.5 text-[10px] font-semibold text-[#17324d] shadow-md border border-[#dce3ea]">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-500 animate-pulse" /> Live
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#f4a340]" /> Soon
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-[#2f6f96]" /> Upcoming
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-slate-400" /> Ended
          </span>
        </div>
      )}
    </div>
  );
}
