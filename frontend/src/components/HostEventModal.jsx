import { useState, useRef, useEffect } from "react";
import {
  AlertTriangle,
  Bold,
  CheckCircle2,
  ImagePlus,
  Italic,
  Link2,
  List,
  Loader2,
  MapPin,
  Phone,
  Search,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { CATEGORIES } from "../constants/events";
import { useAppConfig } from "../contexts/AppConfigContext";
import { eventsService } from "../services/eventsService";
import { uploadService } from "../services/uploadService";
import { geocodeService } from "../services/geocodeService";
import MapView from "./map/MapView";

const QUICK_EMOJIS = ["🎉", "✨", "🎵", "🍕", "📍", "🤝", "💡", "⚽", "🏆", "📞", "🎟️", "📅"];

export default function HostEventModal({
  isOpen,
  onClose,
  onEventCreated,
  userCoords,
}) {
  const config = useAppConfig();
  const clusterDiameter = config.area_cluster_diameter_meters;
  const maxEventsInZone = config.max_events_in_area_cluster;
  const maxBannerMb = config.max_banner_size_mb;

  const [form, setForm] = useState({
    title: "",
    category: "Community",
    venue_name: "",
    address_text: "",
    starts_at: "",
    ends_at: "",
    description: "",
    visibility: "public",
    cover_image_url: "",
    cover_image_file_id: "",
  });

  const [pickedLocation, setPickedLocation] = useState(
    userCoords || { lat: 18.5204, lng: 73.8567 }
  );
  const [locationQuery, setLocationQuery] = useState("");
  const [locationSuggestions, setLocationSuggestions] = useState([]);
  const [searchingLocation, setSearchingLocation] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const [areaDensity, setAreaDensity] = useState(null);
  const [checkingDensity, setCheckingDensity] = useState(false);

  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [bannerError, setBannerError] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);
  const suggestionsBoxRef = useRef(null);

  useEffect(() => {
    if (isOpen && userCoords?.lat !== undefined && userCoords?.lng !== undefined) {
      setPickedLocation({ lat: userCoords.lat, lng: userCoords.lng });
    }
  }, [isOpen, userCoords?.lat, userCoords?.lng]);

  useEffect(() => {
    const q = locationQuery.trim();
    if (!isOpen || q.length < 2) {
      setLocationSuggestions([]);
      return;
    }

    let cancelled = false;
    setSearchingLocation(true);
    const timer = setTimeout(async () => {
      const results = await geocodeService.search(q, userCoords);
      if (!cancelled) {
        setLocationSuggestions(results || []);
        setSearchingLocation(false);
      }
    }, 360);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [locationQuery, isOpen, userCoords]);

  useEffect(() => {
    if (!isOpen || pickedLocation?.lat === undefined || pickedLocation?.lng === undefined) {
      return;
    }
    let cancelled = false;
    setCheckingDensity(true);
    const timer = setTimeout(async () => {
      try {
        const res = await eventsService.checkAreaDensity(
          pickedLocation.lat,
          pickedLocation.lng
        );
        if (!cancelled) setAreaDensity(res);
      } catch {
        if (!cancelled) setAreaDensity(null);
      } finally {
        if (!cancelled) setCheckingDensity(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, pickedLocation?.lat, pickedLocation?.lng]);

  useEffect(() => {
    function handleOutside(e) {
      if (suggestionsBoxRef.current && !suggestionsBoxRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  if (!isOpen) return null;

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function handleSelectSuggestion(place) {
    setPickedLocation({ lat: place.lat, lng: place.lng });
    setLocationQuery(place.name);
    setForm((prev) => ({
      ...prev,
      venue_name: place.name,
      address_text: place.address || place.display_name || "",
    }));
    setShowSuggestions(false);
  }

  async function handleMapPinPicked(coords) {
    setPickedLocation(coords);
    const info = await geocodeService.reverse(coords.lat, coords.lng);
    if (info?.display_name) {
      setForm((prev) => ({
        ...prev,
        venue_name: prev.venue_name.trim() ? prev.venue_name : info.name || prev.venue_name,
        address_text: info.display_name,
      }));
    }
  }

  async function handleBannerFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerError("");

    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      setBannerError("Please choose a JPG, PNG, WEBP, or GIF image.");
      return;
    }
    if (file.size > maxBannerMb * 1024 * 1024) {
      setBannerError(`Image must be smaller than ${maxBannerMb} MB.`);
      return;
    }

    setUploadingBanner(true);
    try {
      const previousFileId = form.cover_image_file_id;
      const uploaded = await uploadService.uploadBanner(file);
      if (previousFileId) {
        uploadService.deleteBanner(previousFileId).catch(() => {});
      }
      setForm((prev) => ({
        ...prev,
        cover_image_url: uploaded.url,
        cover_image_file_id: uploaded.file_id || "",
      }));
    } catch (err) {
      setBannerError(
        err.message || "Could not upload banner image. Check ImageKit server settings."
      );
    } finally {
      setUploadingBanner(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function insertAtCursor(textToInsert) {
    const textarea = textareaRef.current;
    if (!textarea) {
      setForm((prev) => ({ ...prev, description: prev.description + textToInsert }));
      return;
    }
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const prevText = form.description;
    const nextText =
      prevText.substring(0, start) + textToInsert + prevText.substring(end);
    setForm((prev) => ({ ...prev, description: nextText }));
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + textToInsert.length,
        start + textToInsert.length
      );
    }, 0);
  }

  function handleFormat(type) {
    switch (type) {
      case "bold":
        insertAtCursor("**bold text**");
        break;
      case "italic":
        insertAtCursor("*italic text*");
        break;
      case "list":
        insertAtCursor("\n• ");
        break;
      case "link":
        insertAtCursor(" https://example.com ");
        break;
      case "contact":
        insertAtCursor("\nContact: +91 98765 43210 / host@example.com");
        break;
      case "fee":
        insertAtCursor("\nEntry: Free / ₹100 at venue (host-managed)");
        break;
      default:
        break;
    }
  }

  function resetForm() {
    setForm({
      title: "",
      category: "Community",
      venue_name: "",
      address_text: "",
      starts_at: "",
      ends_at: "",
      description: "",
      visibility: "public",
      cover_image_url: "",
      cover_image_file_id: "",
    });
    setLocationQuery("");
    setLocationSuggestions([]);
    setBannerError("");
    setErrorMsg("");
  }

  function handleCancelModal() {
    if (isSubmitting) return;
    if (form.cover_image_file_id) {
      uploadService.deleteBanner(form.cover_image_file_id).catch(() => {});
    }
    resetForm();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg("");

    if (!form.title.trim()) {
      setErrorMsg("Please enter an event name.");
      return;
    }
    if (!form.venue_name.trim()) {
      setErrorMsg("Please search and select a venue or enter a venue name.");
      return;
    }
    if (!form.starts_at || !form.ends_at) {
      setErrorMsg("Please specify both start and end date/time.");
      return;
    }

    const startDate = new Date(form.starts_at);
    const endDate = new Date(form.ends_at);
    if (endDate <= startDate) {
      setErrorMsg("Event end time must be after the start time.");
      return;
    }

    if (areaDensity && !areaDensity.can_host) {
      setErrorMsg(
        `This ${clusterDiameter}m spot already has ${maxEventsInZone} active events. Please move your pin slightly away.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        category: form.category,
        venue_name: form.venue_name.trim(),
        address_text: form.address_text.trim(),
        location: {
          lat: pickedLocation.lat,
          lng: pickedLocation.lng,
        },
        start_at: startDate.toISOString(),
        end_at: endDate.toISOString(),
        time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        description: form.description.trim(),
        visibility: form.visibility,
        cover_image_url: form.cover_image_url || null,
        cover_image_file_id: form.cover_image_file_id || null,
      };

      const created = await eventsService.createEvent(payload);
      resetForm();
      onEventCreated?.(created);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to publish event. Please check your inputs.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const isAreaFull = areaDensity && !areaDensity.can_host;
  const isScheduleInvalid = Boolean(
    form.starts_at &&
      form.ends_at &&
      new Date(form.ends_at).getTime() <= new Date(form.starts_at).getTime()
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17324d]/55 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="host-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) handleCancelModal();
      }}
    >
      <div className="no-scrollbar relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#eef2f6] bg-white/95 backdrop-blur-xs px-6 py-3.5">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
              BRING EVERYONE TOGETHER
            </span>
            <h2 id="host-modal-title" className="text-lg font-bold text-[#17324d]">
              Host an Event
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCancelModal}
            className="grid size-8 place-items-center rounded-lg text-[#657384] hover:bg-[#f3f8fb] hover:text-[#17324d] cursor-pointer"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {errorMsg && (
            <div
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              role="alert"
            >
              {errorMsg}
            </div>
          )}

          {/* 1. Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                Event Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={120}
                placeholder="e.g. Sunday Morning Run, Garba Night"
                value={form.title}
                onChange={(e) => updateField("title", e.target.value)}
                className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => updateField("category", e.target.value)}
                className="w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Start & End Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                Starts At <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={form.starts_at}
                onChange={(e) => updateField("starts_at", e.target.value)}
                className="w-full h-10 px-3 text-xs rounded-xl border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#3e5368] mb-1">
                Ends At <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                min={form.starts_at || undefined}
                value={form.ends_at}
                onChange={(e) => updateField("ends_at", e.target.value)}
                className={`w-full h-10 px-3 text-xs rounded-xl border bg-white text-[#17324d] focus:outline-none focus:ring-2 ${
                  isScheduleInvalid
                    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-200"
                    : "border-[#d4dfe6] focus:border-[#2f6f96] focus:ring-[#2f6f96]/20"
                }`}
              />
              {isScheduleInvalid && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  End date/time must be strictly after the start date/time.
                </p>
              )}
            </div>
          </div>

          {/* 3. Location Search Autocomplete + Spacious Interactive Map Pin Picker */}
          <div className="space-y-2.5 rounded-xl border border-[#dce3ea] bg-[#f8fafc] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold text-[#17324d]">
                  Location & Exact Map Pin <span className="text-rose-500">*</span>
                </label>
                <p className="text-[11px] text-[#657384]">
                  Search a place below to auto-pin, or click / drag the pin on the map.
                </p>
              </div>

              {checkingDensity ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
                  <Loader2 className="size-3 animate-spin" /> Checking {clusterDiameter}m spot...
                </span>
              ) : areaDensity ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold border ${
                    isAreaFull
                      ? "bg-rose-50 border-rose-200 text-rose-700"
                      : "bg-emerald-50 border-emerald-200 text-emerald-700"
                  }`}
                >
                  {isAreaFull ? (
                    <AlertTriangle className="size-3" />
                  ) : (
                    <CheckCircle2 className="size-3" />
                  )}
                  <span>
                    {areaDensity.active_count}/{areaDensity.max_allowed} in {clusterDiameter}m zone
                  </span>
                </span>
              ) : null}
            </div>

            {/* Autocomplete Location Search Input */}
            <div className="relative" ref={suggestionsBoxRef}>
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#8b98a6]" />
              <input
                type="text"
                placeholder="Type location, landmark, street or city to search..."
                value={locationQuery}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setLocationQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                className="w-full h-9 pl-9 pr-8 text-xs rounded-lg border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20"
              />
              {searchingLocation && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-3.5 animate-spin text-[#2f6f96]" />
              )}

              {showSuggestions && locationSuggestions.length > 0 && (
                <ul className="no-scrollbar absolute left-0 right-0 top-10 z-30 max-h-48 overflow-y-auto rounded-xl border border-[#dce3ea] bg-white shadow-xl divide-y divide-[#f1f5f9]">
                  {locationSuggestions.map((item) => (
                    <li key={item.place_id}>
                      <button
                        type="button"
                        onClick={() => handleSelectSuggestion(item)}
                        className="w-full flex items-start gap-2.5 px-3 py-2 text-left hover:bg-[#f3f8fb] transition-colors cursor-pointer"
                      >
                        <MapPin className="size-3.5 shrink-0 text-[#f4a340] mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#17324d] truncate">
                            {item.name}
                          </p>
                          <p className="text-[10px] text-[#657384] truncate">
                            {item.address}
                          </p>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Venue Name & Address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="Venue name (e.g. Shivaji Park Gate 2)"
                value={form.venue_name}
                onChange={(e) => updateField("venue_name", e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-1 focus:ring-[#2f6f96]"
              />
              <input
                type="text"
                placeholder="Address / landmark (auto-filled or custom)"
                value={form.address_text}
                onChange={(e) => updateField("address_text", e.target.value)}
                className="w-full h-9 px-3 text-xs rounded-lg border border-[#d4dfe6] bg-white text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-1 focus:ring-[#2f6f96]"
              />
            </div>

            {/* Increased Map Height & Area inside Host Event Modal */}
            <div className="h-72 sm:h-80 w-full rounded-xl overflow-hidden border border-[#dce3ea]">
              <MapView
                isPickerMode={true}
                pickerLocation={pickedLocation}
                onPickLocation={handleMapPinPicked}
                userCoords={userCoords}
                clusterDiameterMeters={clusterDiameter}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#657384]">
              <span>
                Pin: {pickedLocation.lat.toFixed(5)}, {pickedLocation.lng.toFixed(5)}
              </span>
              <span>Click map or drag pin • Orange ring = {clusterDiameter}m zone</span>
            </div>
          </div>

          {/* 4. ImageKit Event Banner Uploader */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#3e5368]">
              Event Cover Banner{" "}
              <span className="font-normal text-[#8996a3]">
                (Optional · Stored via ImageKit · Max {maxBannerMb} MB)
              </span>
            </label>

            {form.cover_image_url ? (
              <div className="relative overflow-hidden rounded-xl border border-[#dce3ea] bg-[#17324d]">
                <img
                  src={form.cover_image_url}
                  alt="Event cover preview"
                  className="h-40 w-full object-cover"
                />
                <div className="absolute top-2 right-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#17324d] shadow-xs hover:bg-white cursor-pointer"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (form.cover_image_file_id) {
                        uploadService.deleteBanner(form.cover_image_file_id).catch(() => {});
                      }
                      setForm((p) => ({
                        ...p,
                        cover_image_url: "",
                        cover_image_file_id: "",
                      }));
                    }}
                    className="grid size-7 place-items-center rounded-lg bg-rose-600/90 text-white shadow-xs hover:bg-rose-700 cursor-pointer"
                    aria-label="Remove banner"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingBanner}
                className="w-full flex items-center justify-between rounded-xl border border-dashed border-[#b8cad7] bg-[#f8fafc] px-4 py-3 text-left hover:border-[#2f6f96] hover:bg-[#f1f7fb] transition-colors cursor-pointer disabled:opacity-60"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-lg bg-[#e8f2f8] text-[#2f6f96]">
                    {uploadingBanner ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <ImagePlus className="size-4" />
                    )}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#17324d]">
                      {uploadingBanner
                        ? "Uploading banner to ImageKit..."
                        : "Upload Event Banner Image"}
                    </p>
                    <p className="text-[10px] text-[#657384]">
                      JPG, PNG, WEBP or GIF · Saves to /AttendMyEvent/events/banners
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-white border border-[#dce3ea] px-3 py-1.5 text-[11px] font-semibold text-[#17324d]">
                  Browse
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleBannerFileSelect}
              className="hidden"
            />
            {bannerError && (
              <p className="text-[11px] font-medium text-rose-600">{bannerError}</p>
            )}
          </div>

          {/* 5. Multi-functional Event Details & Formatting */}
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[#3e5368]">
              Event Details & Instructions{" "}
              <span className="font-normal text-[#8996a3]">
                (format text, emojis, links, contact or entry notes)
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-[#d4dfe6] bg-[#f1f5f9] px-2.5 py-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => handleFormat("bold")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-bold text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Bold"
              >
                <Bold className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => handleFormat("italic")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Italic"
              >
                <Italic className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => handleFormat("list")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Bullet list"
              >
                <List className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => handleFormat("link")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-medium text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Insert URL"
              >
                <Link2 className="size-3" /> Link
              </button>
              <button
                type="button"
                onClick={() => handleFormat("contact")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-medium text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Insert contact details"
              >
                <Phone className="size-3" /> Contact
              </button>
              <button
                type="button"
                onClick={() => handleFormat("fee")}
                className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-medium text-[#17324d] border border-[#dce3ea] hover:bg-[#e8f2f8] cursor-pointer"
                title="Insert entry info"
              >
                <Wallet className="size-3" /> Entry
              </button>

              <div className="mx-1 h-4 w-px bg-[#cbd5e1]" />

              <div className="flex items-center gap-1">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => insertAtCursor(emoji)}
                    className="text-sm hover:scale-125 transition-transform cursor-pointer"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              ref={textareaRef}
              rows={4}
              placeholder="Share schedule highlights, what to bring, registration link, host contact, or entry fee details..."
              value={form.description}
              onChange={(e) => updateField("description", e.target.value)}
              className="no-scrollbar w-full rounded-b-xl border border-[#d4dfe6] bg-white p-3 text-xs sm:text-sm text-[#17324d] focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20 resize-y"
            />
          </div>

          {/* Host Responsibility & Deletion Policy Notice */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-900">
            <strong>Host Notice:</strong> AttendMyEvent is only a medium for connecting people.
            As the host, you are directly responsible for event execution, cancellations,
            payments, and refunds. Listed events can be permanently deleted only within{" "}
            <strong>{config.host_delete_window_minutes} minutes</strong> of posting (after
            that, you can mark the event as cancelled).
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#eef2f6]">
            <button
              type="button"
              onClick={handleCancelModal}
              disabled={isSubmitting}
              className="rounded-xl border border-[#dce3ea] px-4 py-2 text-xs font-semibold text-[#556575] hover:bg-[#f6f8fb] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || uploadingBanner || isAreaFull || isScheduleInvalid}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2f6f96] px-5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#24577a] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              <span>{isSubmitting ? "Publishing..." : "Publish Event"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
