import { useState, useEffect } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  MessageCircle,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import {
  buildProfessionalShareMessage,
  generateEventCardBlob,
  getEventShareUrl,
} from "../utils/shareCard";
import { eventsService } from "../services/eventsService";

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

export default function ShareEventModal({
  event,
  isOpen,
  onClose,
  onShared,
  justPublished = false,
}) {
  const [cardFormat, setCardFormat] = useState("post"); // "post" (4:5) | "story" (9:16)
  const [previewUrl, setPreviewUrl] = useState("");
  const [renderingPreview, setRenderingPreview] = useState(false);
  const [copiedState, setCopiedState] = useState("");
  const [downloadingFormat, setDownloadingFormat] = useState("");
  const [draftMessage, setDraftMessage] = useState("");

  useEffect(() => {
    if (event) {
      setDraftMessage(buildProfessionalShareMessage(event));
      setCopiedState("");
    }
  }, [event]);

  // Render pixel-accurate preview directly from the exact PNG invitation card generator
  useEffect(() => {
    if (!isOpen || !event) return;
    let active = true;
    let createdObjectUrl = "";

    setRenderingPreview(true);
    generateEventCardBlob(event, cardFormat)
      .then((blob) => {
        if (!active || !blob) return;
        createdObjectUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdObjectUrl);
      })
      .finally(() => {
        if (active) setRenderingPreview(false);
      });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isOpen, event, cardFormat]);

  if (!isOpen || !event) return null;

  const eventUrl = getEventShareUrl(event.id);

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
    setTimeout(() => setCopiedState(""), 2600);
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(eventUrl);
      flashCopied("link");
      trackShare();
    } catch {
      // ignore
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

  async function handleDownloadCard(format = cardFormat) {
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
    setCardFormat("story");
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
      const blob = await generateEventCardBlob(event, cardFormat);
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
      // Dismissed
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
      <div className="no-scrollbar relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white shadow-2xl border border-[#dce3ea]">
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
              {justPublished ? "Invite People to Your Event" : "Share Event Invitation Card"}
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
        <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* LEFT: Pixel-Accurate Live Invitation Card Preview */}
          <div className="md:col-span-5 space-y-3">
            {/* Format Switcher */}
            <div className="grid grid-cols-2 rounded-xl bg-[#f1f5f9] p-1 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setCardFormat("post")}
                className={`rounded-lg py-1.5 transition-all cursor-pointer ${
                  cardFormat === "post"
                    ? "bg-white text-[#17324d] shadow-xs"
                    : "text-[#657384] hover:text-[#17324d]"
                }`}
              >
                Post Card (4:5)
              </button>
              <button
                type="button"
                onClick={() => setCardFormat("story")}
                className={`rounded-lg py-1.5 transition-all cursor-pointer ${
                  cardFormat === "story"
                    ? "bg-white text-[#17324d] shadow-xs"
                    : "text-[#657384] hover:text-[#17324d]"
                }`}
              >
                Story Card (9:16)
              </button>
            </div>

            {/* Rendered Card Image Frame */}
            <div className="flex items-center justify-center rounded-2xl border border-[#dce3ea] bg-[#f6f8fb] p-2.5 min-h-[300px]">
              {renderingPreview && !previewUrl ? (
                <div className="flex flex-col items-center gap-2 text-xs text-[#657384]">
                  <Loader2 className="size-5 animate-spin text-[#2f6f96]" />
                  <span>Rendering card...</span>
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Invitation card preview for ${event.title}`}
                  className={`rounded-xl shadow-md object-contain ${
                    cardFormat === "story" ? "max-h-[410px] w-auto" : "w-full h-auto"
                  }`}
                />
              ) : null}
            </div>

            {/* Download Active Card PNG Button */}
            <button
              type="button"
              onClick={() => handleDownloadCard(cardFormat)}
              disabled={Boolean(downloadingFormat)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#17324d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#24577a] transition-colors shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Download className="size-3.5 text-[#ffc46f]" />
              <span>
                {downloadingFormat
                  ? "Saving PNG..."
                  : cardFormat === "story"
                  ? "Download Story Card (PNG)"
                  : "Download Post Card (PNG)"}
              </span>
            </button>
          </div>

          {/* RIGHT: Direct Share Channels + Drafted Professional Message */}
          <div className="md:col-span-7 space-y-4">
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
                  9:16 Story Card downloaded &amp; event link copied! Add the image to your Instagram Story and paste the Link Sticker.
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
