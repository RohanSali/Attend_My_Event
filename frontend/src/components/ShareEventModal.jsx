import { useState, useEffect } from "react";
import {
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  MapPin,
  MessageCircle,
  Share2,
  Sparkles,
  X,
} from "lucide-react";

function InstagramIcon({ className = "size-4" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}
import { formatEventRange } from "../utils/date";
import { getStatusLabel } from "../utils/eventStatus";
import {
  buildProfessionalShareMessage,
  generateEventCardBlob,
  getEventShareUrl,
} from "../utils/shareCard";
import { eventsService } from "../services/eventsService";

export default function ShareEventModal({
  event,
  isOpen,
  onClose,
  onShared,
  justPublished = false,
}) {
  const [copiedState, setCopiedState] = useState("");
  const [downloadingFormat, setDownloadingFormat] = useState("");
  const [draftMessage, setDraftMessage] = useState("");

  useEffect(() => {
    if (event) {
      setDraftMessage(buildProfessionalShareMessage(event));
      setCopiedState("");
    }
  }, [event]);

  if (!isOpen || !event) return null;

  const eventUrl = getEventShareUrl(event.id);
  const statusLabel = getStatusLabel(event);

  async function trackShare() {
    try {
      const res = await eventsService.recordShare(event.id);
      if (res?.shares_count !== undefined) {
        onShared?.(event.id, res.shares_count);
      }
    } catch {
      // Non-blocking analytics increment
    }
  }

  function flashCopied(label) {
    setCopiedState(label);
    setTimeout(() => setCopiedState(""), 2500);
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(eventUrl);
      flashCopied("link");
      trackShare();
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(draftMessage);
      flashCopied("message");
      trackShare();
    } catch {
      // ignore
    }
  }

  function handleShareWhatsApp() {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(draftMessage)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    trackShare();
  }

  async function handleDownloadCard(format = "post") {
    setDownloadingFormat(format);
    try {
      const blob = await generateEventCardBlob(event, format);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = (event.title || "event")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 32);
      a.href = url;
      a.download = `attendmyevent-${slug}-${format}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      trackShare();
      flashCopied(format === "story" ? "story-card" : "post-card");
    } finally {
      setDownloadingFormat("");
    }
  }

  async function handleInstagramStory() {
    await handleDownloadCard("story");
    try {
      await navigator.clipboard.writeText(eventUrl);
      flashCopied("insta-story");
    } catch {
      // ignore
    }
  }

  async function handleInstagramDM() {
    try {
      await navigator.clipboard.writeText(draftMessage);
      flashCopied("insta-dm");
      trackShare();
    } catch {
      // ignore
    }
    window.open("https://www.instagram.com/direct/inbox/", "_blank", "noopener,noreferrer");
  }

  async function handleNativeShare() {
    if (!navigator.share) return;
    try {
      const blob = await generateEventCardBlob(event, "post");
      const file = blob
        ? new File([blob], "attendmyevent-invite.png", { type: "image/png" })
        : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: event.title,
          text: draftMessage,
          url: eventUrl,
          files: [file],
        });
      } else {
        await navigator.share({
          title: event.title,
          text: draftMessage,
          url: eventUrl,
        });
      }
      trackShare();
    } catch {
      // User dismissed share sheet
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17324d]/55 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="no-scrollbar relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#eef2f6] bg-white/95 backdrop-blur-xs px-5 py-3.5">
          <div>
            {justPublished ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                <Sparkles className="size-3" /> Event Published Live!
              </span>
            ) : (
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#2f6f96]">
                SHARE INVITATION
              </span>
            )}
            <h2 id="share-modal-title" className="text-base sm:text-lg font-bold text-[#17324d]">
              {justPublished ? "Invite People to Your Event" : "Share Event Card & Invite"}
            </h2>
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

        {/* Body */}
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
          {/* LEFT: Predesigned Visual Invitation Card Preview */}
          <div className="md:col-span-5 space-y-3">
            <div className="overflow-hidden rounded-2xl bg-[#17324d] p-3 text-white shadow-lg">
              <div className="flex items-center justify-between mb-2.5 px-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-tight">
                  <span className="grid size-4 place-items-center rounded bg-[#2f6f96] text-[10px] font-bold text-white">
                    a
                  </span>
                  attend<span className="font-medium text-[#8bc4e4]">my</span>event
                </span>
                <span className="rounded-full bg-[#f4a340]/20 px-2 py-0.5 text-[8px] font-bold tracking-wider text-[#ffc46f] uppercase">
                  Invitation
                </span>
              </div>

              <div className="overflow-hidden rounded-xl bg-white text-[#17324d]">
                {event.cover_image_url ? (
                  <div className="relative h-28 w-full overflow-hidden bg-[#17324d]">
                    <img
                      src={event.cover_image_url}
                      alt={event.title}
                      className="size-full object-cover"
                    />
                    <span className="absolute top-2 left-2 rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold text-[#17324d]">
                      {event.category}
                    </span>
                    <span className="absolute top-2 right-2 rounded-full bg-[#f4a340] px-2 py-0.5 text-[9px] font-bold text-[#17324d]">
                      {statusLabel}
                    </span>
                  </div>
                ) : (
                  <div className="relative h-20 w-full bg-gradient-to-r from-[#24577a] to-[#2f6f96] p-2.5 flex items-start justify-between">
                    <span className="rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-bold text-[#17324d]">
                      {event.category}
                    </span>
                    <span className="rounded-full bg-[#f4a340] px-2 py-0.5 text-[9px] font-bold text-[#17324d]">
                      {statusLabel}
                    </span>
                  </div>
                )}

                <div className="p-3 space-y-2">
                  <h3 className="text-sm font-extrabold leading-snug text-[#17324d] line-clamp-2">
                    {event.title}
                  </h3>
                  <div className="space-y-1 rounded-lg bg-[#f6f8fb] p-2 text-[10px] text-[#3e5368]">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <Calendar className="size-3 text-[#2f6f96] shrink-0" />
                      <span className="truncate">
                        {formatEventRange(event.start_at, event.end_at)}
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5 font-medium">
                      <MapPin className="size-3 text-[#f4a340] shrink-0" />
                      <span className="truncate">{event.venue_name}</span>
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-[9px] text-[#657384]">
                    <span className="font-semibold truncate">
                      Host: {event.host_name || "Event Host"}
                    </span>
                    <span className="font-bold text-[#2f6f96]">
                      {event.interested_count || 0} interested
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Download Card PNG Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleDownloadCard("post")}
                disabled={Boolean(downloadingFormat)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dce3ea] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#17324d] hover:bg-[#f3f8fb] hover:border-[#2f6f96] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="size-3.5 text-[#2f6f96]" />
                <span>{downloadingFormat === "post" ? "Saving..." : "Post Card"}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadCard("story")}
                disabled={Boolean(downloadingFormat)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#dce3ea] bg-white px-2.5 py-2 text-[11px] font-semibold text-[#17324d] hover:bg-[#f3f8fb] hover:border-[#2f6f96] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="size-3.5 text-[#f4a340]" />
                <span>{downloadingFormat === "story" ? "Saving..." : "Story 9:16"}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Direct Share Channels + Drafted Professional Message */}
          <div className="md:col-span-7 space-y-4">
            {/* Quick Channels */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#657384] mb-2">
                Share Directly
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#16835d] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#126c4d] transition-colors shadow-2xs cursor-pointer"
                >
                  <MessageCircle className="size-4" />
                  <span>WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleInstagramStory}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#833ab4] via-[#c13584] to-[#f77737] px-3 py-2.5 text-xs font-semibold text-white hover:opacity-95 transition-opacity shadow-2xs cursor-pointer"
                >
                  <InstagramIcon className="size-4" />
                  <span>Instagram Story</span>
                </button>

                <button
                  type="button"
                  onClick={handleInstagramDM}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#dce3ea] bg-white px-3 py-2 text-xs font-semibold text-[#17324d] hover:bg-[#f3f8fb] transition-colors cursor-pointer"
                >
                  <ExternalLink className="size-3.5 text-[#c13584]" />
                  <span>Instagram DM</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#dce3ea] bg-white px-3 py-2 text-xs font-semibold text-[#17324d] hover:bg-[#f3f8fb] transition-colors cursor-pointer"
                >
                  {copiedState === "link" ? (
                    <>
                      <Check className="size-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Link Copied!</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="size-3.5 text-[#2f6f96]" />
                      <span>Copy Event Link</span>
                    </>
                  )}
                </button>
              </div>

              {typeof navigator !== "undefined" && typeof navigator.share === "function" && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="mt-2 w-full flex items-center justify-center gap-2 rounded-xl bg-[#2f6f96] px-3 py-2 text-xs font-semibold text-white hover:bg-[#24577a] transition-colors cursor-pointer"
                >
                  <Share2 className="size-3.5" />
                  <span>Share via Device Sheet (Card + Message)</span>
                </button>
              )}

              {copiedState === "insta-story" && (
                <p className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-800">
                  9:16 Story Card downloaded & event link copied! Add the image to your Instagram Story and paste the Link Sticker.
                </p>
              )}
              {copiedState === "insta-dm" && (
                <p className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] text-emerald-800">
                  Professional invite message copied! Paste it directly in Instagram Direct.
                </p>
              )}
            </div>

            {/* Drafted Professional Message */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#657384]">
                  Drafted Invitation Message
                </label>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2f6f96] hover:underline cursor-pointer"
                >
                  {copiedState === "message" ? (
                    <>
                      <Check className="size-3 text-emerald-600" />
                      <span className="text-emerald-700">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>Copy Message</span>
                    </>
                  )}
                </button>
              </div>
              <textarea
                rows={7}
                value={draftMessage}
                onChange={(e) => setDraftMessage(e.target.value)}
                className="no-scrollbar w-full rounded-xl border border-[#dce3ea] bg-[#f8fafc] p-3 text-xs leading-relaxed text-[#17324d] focus:bg-white focus:border-[#2f6f96] focus:outline-none focus:ring-2 focus:ring-[#2f6f96]/20 resize-none"
              />
            </div>

            {/* Direct Link Box */}
            <div className="flex items-center gap-2 rounded-xl border border-[#e5ecf2] bg-[#f6f8fb] px-3 py-2 text-[11px] text-[#556575]">
              <Link2 className="size-3.5 shrink-0 text-[#2f6f96]" />
              <span className="truncate flex-1 font-mono text-[10px]">{eventUrl}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
