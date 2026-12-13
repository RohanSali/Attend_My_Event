import { formatEventRange } from "./date";
import { getEventStatus, getStatusLabel } from "./eventStatus";

export function getEventShareUrl(eventId) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/event/${eventId}`;
}

export function buildProfessionalShareMessage(event) {
  const url = getEventShareUrl(event.id);
  const when = formatEventRange(event.start_at, event.end_at);
  const venueLine = event.address_text
    ? `${event.venue_name}, ${event.address_text}`
    : event.venue_name;

  const cleanExcerpt = (event.description || "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);

  const lines = [
    `You're invited to *${event.title}*`,
    "",
    `Date & Time: ${when}`,
    `Venue: ${venueLine}`,
    `Category: ${event.category || "Community"}`,
    `Hosted by: ${event.host_name || "Event Host"}`,
  ];

  if (cleanExcerpt) {
    lines.push(
      "",
      `${cleanExcerpt}${(event.description || "").trim().length > 150 ? "..." : ""}`
    );
  }

  lines.push(
    "",
    "View event details & directions on AttendMyEvent:",
    url
  );

  return lines.join("\n");
}

function truncateLine(ctx, text, maxWidth) {
  const str = String(text || "").trim();
  if (!str) return "";
  if (ctx.measureText(str).width <= maxWidth) return str;
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${str.slice(0, mid).trimEnd()}…`).width <= maxWidth) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return `${str.slice(0, Math.max(1, lo)).trimEnd()}…`;
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 2) {
  const cleaned = String(text || "").replace(/\s+/g, " ").trim();
  if (!cleaned || maxLines <= 0) return [];
  const words = cleaned.split(" ");
  const lines = [];
  let current = "";

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (!current) {
        // Single very long token
        lines.push(truncateLine(ctx, word, maxWidth));
        current = "";
      } else {
        lines.push(current);
        current = word;
      }
      if (lines.length === maxLines - 1) {
        const rest = [current, ...words.slice(i + 1)].filter(Boolean).join(" ");
        if (rest) {
          lines.push(truncateLine(ctx, rest, maxWidth));
        }
        return lines;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(truncateLine(ctx, current, maxWidth));
  }
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, radii) {
  const [tl, tr, br, bl] =
    typeof radii === "number" ? [radii, radii, radii, radii] : radii;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl);
  ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

function drawCalendarVector(ctx, cx, cy, size, color) {
  const half = size / 2;
  const x = cx - half;
  const y = cy - half;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  drawRoundedRect(ctx, x, y + 3, size, size - 3, 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.3, y);
  ctx.lineTo(x + size * 0.3, y + 6);
  ctx.moveTo(x + size * 0.7, y);
  ctx.lineTo(x + size * 0.7, y + 6);
  ctx.moveTo(x, y + size * 0.42);
  ctx.lineTo(x + size, y + size * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawPinVector(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const r = size * 0.34;
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.12, r, Math.PI * 0.85, Math.PI * 0.15, false);
  ctx.lineTo(cx, cy + size * 0.48);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.12, size * 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function loadImageCors(url) {
  return new Promise((resolve) => {
    if (!url) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function getStatusPillStyle(status) {
  switch (status) {
    case "live":
      return { bg: "#059669", text: "#ffffff" };
    case "starting_soon":
      return { bg: "#f4a340", text: "#17324d" };
    case "cancelled":
      return { bg: "#c43d4b", text: "#ffffff" };
    case "ended":
      return { bg: "#64748b", text: "#ffffff" };
    default:
      return { bg: "#17324d", text: "#ffffff" };
  }
}

/**
 * Render a clean, editorial, zero-overlap Event Invitation Card PNG.
 * format: "post" (1080x1350, 4:5) | "story" (1080x1920, 9:16)
 */
export async function generateEventCardBlob(event, format = "post") {
  const isStory = format === "story";
  const width = 1080;
  const height = isStory ? 1920 : 1350;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  const FONT_SANS = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  const FONT_SERIF = 'Georgia, "Times New Roman", serif';

  // 1. Refined Deep Navy Backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#12283e");
  bgGrad.addColorStop(0.5, "#193a59");
  bgGrad.addColorStop(1, "#0e2033");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural corner rings
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(width - 90, 110, 290, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(90, height - 110, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 2. Top Brand Header
  const padX = 72;
  const topY = isStory ? 112 : 58;

  // Iconic AttendMyEvent logo badge [14, 14, 14, 4]
  drawRoundedRect(ctx, padX, topY, 50, 50, [14, 14, 14, 4]);
  ctx.fillStyle = "#2f6f96";
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 32px ${FONT_SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("a", padX + 25, topY + 26);

  // Wordmark
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const wordX = padX + 66;
  const wordY = topY + 26;
  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("attend", wordX, wordY);
  const wAttend = ctx.measureText("attend").width;
  ctx.font = `500 28px ${FONT_SANS}`;
  ctx.fillStyle = "#8bc4e4";
  ctx.fillText("my", wordX + wAttend, wordY);
  const wMy = ctx.measureText("my").width;
  ctx.font = `800 28px ${FONT_SANS}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("event", wordX + wAttend + wMy, wordY);

  // Centered right pill: "YOU'RE INVITED"
  const invLabel = "YOU'RE INVITED";
  ctx.font = `700 16px ${FONT_SANS}`;
  const invW = ctx.measureText(invLabel).width + 44;
  const invH = 38;
  const invX = width - padX - invW;
  const invY = topY + (50 - invH) / 2;
  drawRoundedRect(ctx, invX, invY, invW, invH, 19);
  ctx.fillStyle = "rgba(244, 163, 64, 0.14)";
  ctx.fill();
  ctx.strokeStyle = "rgba(244, 163, 64, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#ffc46f";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(invLabel, invX + invW / 2, invY + invH / 2 + 1);

  // 3. Elevated White Editorial Card
  const cardX = padX;
  const cardY = topY + (isStory ? 96 : 76);
  const cardW = width - padX * 2;
  const footerReserve = isStory ? 132 : 96;
  const cardH = height - cardY - footerReserve;

  ctx.save();
  ctx.shadowColor = "rgba(5, 14, 26, 0.36)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Clip all inner card elements neatly
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.clip();

  // 4. Hero Banner Band
  const bannerH = isStory ? 600 : 390;
  const coverImg = await loadImageCors(event.cover_image_url);

  if (coverImg) {
    const scale = Math.max(cardW / coverImg.width, bannerH / coverImg.height);
    const drawW = coverImg.width * scale;
    const drawH = coverImg.height * scale;
    ctx.drawImage(
      coverImg,
      cardX + (cardW - drawW) / 2,
      cardY + (bannerH - drawH) / 2,
      drawW,
      drawH
    );

    // Subtle top & bottom gradient scrims for crisp pill legibility
    const topScrim = ctx.createLinearGradient(0, cardY, 0, cardY + 110);
    topScrim.addColorStop(0, "rgba(15, 34, 54, 0.42)");
    topScrim.addColorStop(1, "rgba(15, 34, 54, 0)");
    ctx.fillStyle = topScrim;
    ctx.fillRect(cardX, cardY, cardW, 110);

    const botScrim = ctx.createLinearGradient(0, cardY + bannerH - 90, 0, cardY + bannerH);
    botScrim.addColorStop(0, "rgba(15, 34, 54, 0)");
    botScrim.addColorStop(1, "rgba(15, 34, 54, 0.35)");
    ctx.fillStyle = botScrim;
    ctx.fillRect(cardX, cardY + bannerH - 90, cardW, 90);
  } else {
    const heroGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + bannerH);
    heroGrad.addColorStop(0, "#17324d");
    heroGrad.addColorStop(0.6, "#24577a");
    heroGrad.addColorStop(1, "#2f6f96");
    ctx.fillStyle = heroGrad;
    ctx.fillRect(cardX, cardY, cardW, bannerH);

    // Tasteful subtle decorative circles inside banner
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cardX + cardW - 110, cardY + bannerH - 40, 210, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cardX + cardW - 110, cardY + bannerH - 40, 145, 0, Math.PI * 2);
    ctx.stroke();

    // Refined editorial centered subtitle inside banner
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255, 196, 111, 0.9)";
    ctx.font = `700 18px ${FONT_SANS}`;
    ctx.fillText("JOIN THE GATHERING", cardX + 52, cardY + bannerH - 110);

    ctx.fillStyle = "#ffffff";
    ctx.font = `italic 500 46px ${FONT_SERIF}`;
    ctx.fillText(
      truncateLine(ctx, event.category || "Community Event", cardW - 104),
      cardX + 52,
      cardY + bannerH - 60
    );
  }

  // Crisp amber accent line along bottom edge of banner
  ctx.fillStyle = "#f4a340";
  ctx.fillRect(cardX, cardY + bannerH - 6, cardW, 6);

  // Top-left Category Pill & Top-right Status Pill (perfectly centered text)
  const pillY = cardY + 32;
  const pillH = 40;
  ctx.font = `700 17px ${FONT_SANS}`;
  const catText = truncateLine(ctx, (event.category || "Community").toUpperCase(), 420);
  const catW = ctx.measureText(catText).width + 40;
  drawRoundedRect(ctx, cardX + 32, pillY, catW, pillH, 20);
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.fill();
  ctx.fillStyle = "#17324d";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(catText, cardX + 32 + catW / 2, pillY + pillH / 2 + 1);

  const statusKey = getEventStatus(event);
  const statusStyle = getStatusPillStyle(statusKey);
  const statusText = getStatusLabel(event).toUpperCase();
  const stW = ctx.measureText(statusText).width + 40;
  const stX = cardX + cardW - 32 - stW;
  drawRoundedRect(ctx, stX, pillY, stW, pillH, 20);
  ctx.fillStyle = statusStyle.bg;
  ctx.fill();
  ctx.fillStyle = statusStyle.text;
  ctx.fillText(statusText, stX + stW / 2, pillY + pillH / 2 + 1);

  // 5. Card Body (Strict vertical budget — guaranteed zero overlap with footer)
  const innerX = cardX + 52;
  const innerW = cardW - 104;
  const footerHeight = 112;
  const footerTopY = cardY + cardH - footerHeight;

  let cursorY = cardY + bannerH + (isStory ? 54 : 44);

  // Eyebrow with amber dot
  ctx.fillStyle = "#f4a340";
  ctx.beginPath();
  ctx.arc(innerX + 6, cursorY, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#2f6f96";
  ctx.font = `700 16px ${FONT_SANS}`;
  ctx.fillText("EVENT INVITATION", innerX + 20, cursorY + 1);
  cursorY += 36;

  // Event Title (max 2 lines)
  ctx.fillStyle = "#17324d";
  const titleFontSize = isStory ? 50 : 44;
  const titleLineHeight = isStory ? 60 : 53;
  ctx.font = `800 ${titleFontSize}px ${FONT_SANS}`;
  ctx.textBaseline = "top";
  const titleLines = wrapCanvasText(ctx, event.title || "Untitled Event", innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += titleLineHeight;
  }
  cursorY += isStory ? 28 : 20;

  // Structured Details Box (Date & Time + Venue + optional Address)
  const hasAddress = Boolean(event.address_text && event.address_text.trim());
  const row1H = 92;
  const row2H = hasAddress ? 114 : 92;
  const detailsBoxH = row1H + row2H;

  drawRoundedRect(ctx, innerX, cursorY, innerW, detailsBoxH, 20);
  ctx.fillStyle = "#f6f8fb";
  ctx.fill();
  ctx.strokeStyle = "#dce3ea";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Row 1: Date & Time
  const iconBoxX = innerX + 24;
  const textColX = innerX + 86;
  const textColW = innerW - 110;

  drawRoundedRect(ctx, iconBoxX, cursorY + 23, 46, 46, 12);
  ctx.fillStyle = "#e8f2f8";
  ctx.fill();
  drawCalendarVector(ctx, iconBoxX + 23, cursorY + 46, 22, "#2f6f96");

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#657384";
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillText("DATE & TIME", textColX, cursorY + 22);

  ctx.fillStyle = "#17324d";
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(
    truncateLine(ctx, formatEventRange(event.start_at, event.end_at), textColW),
    textColX,
    cursorY + 46
  );

  // Subtle divider between Row 1 and Row 2
  const dividerY = cursorY + row1H;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX + 24, dividerY);
  ctx.lineTo(innerX + innerW - 24, dividerY);
  ctx.stroke();

  // Row 2: Venue & Address
  drawRoundedRect(ctx, iconBoxX, dividerY + 24, 46, 46, 12);
  ctx.fillStyle = "#fff3df";
  ctx.fill();
  drawPinVector(ctx, iconBoxX + 23, dividerY + 47, 22, "#c57a1a");

  ctx.fillStyle = "#657384";
  ctx.font = `700 14px ${FONT_SANS}`;
  ctx.fillText("LOCATION", textColX, dividerY + 21);

  ctx.fillStyle = "#17324d";
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText(
    truncateLine(ctx, event.venue_name || "Location pinned on map", textColW),
    textColX,
    dividerY + 45
  );

  if (hasAddress) {
    ctx.fillStyle = "#657384";
    ctx.font = `400 18px ${FONT_SANS}`;
    ctx.fillText(
      truncateLine(ctx, event.address_text, textColW),
      textColX,
      dividerY + 77
    );
  }

  cursorY += detailsBoxH + (isStory ? 34 : 24);

  // Dynamic Description Preview — strictly fits remaining safe vertical space
  const descClean = (event.description || "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const descLineH = isStory ? 38 : 34;
  const availableForDesc = footerTopY - cursorY - 22;
  const maxDescLines = Math.min(isStory ? 7 : 3, Math.floor(availableForDesc / descLineH));

  if (descClean && maxDescLines >= 1) {
    ctx.fillStyle = "#4b5e71";
    ctx.font = `400 ${isStory ? 24 : 22}px ${FONT_SANS}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const descLines = wrapCanvasText(ctx, descClean, innerW, maxDescLines);
    for (const dLine of descLines) {
      ctx.fillText(dLine, innerX, cursorY);
      cursorY += descLineH;
    }
  }

  // 6. Clean Pinned Host & Stats Footer inside Card
  ctx.fillStyle = "#fafcfe";
  ctx.fillRect(cardX, footerTopY, cardW, footerHeight);

  ctx.strokeStyle = "#e6edf3";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX, footerTopY);
  ctx.lineTo(cardX + cardW, footerTopY);
  ctx.stroke();

  const footerMidY = footerTopY + footerHeight / 2;

  // Host Avatar Circle
  ctx.fillStyle = "#17324d";
  ctx.beginPath();
  ctx.arc(innerX + 26, footerMidY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText((event.host_name || "H").charAt(0).toUpperCase(), innerX + 26, footerMidY + 1);

  // Public Engagement Pill on Right (measure first so host name never collides)
  const statsLabel = `${event.interested_count || 0} Interested  •  ${event.views_count || 0} Views`;
  ctx.font = `700 17px ${FONT_SANS}`;
  const statsW = ctx.measureText(statsLabel).width + 36;
  const statsH = 40;
  const statsX = innerX + innerW - statsW;
  const statsY = footerMidY - statsH / 2;
  drawRoundedRect(ctx, statsX, statsY, statsW, statsH, 20);
  ctx.fillStyle = "#e8f2f8";
  ctx.fill();
  ctx.fillStyle = "#24577a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(statsLabel, statsX + statsW / 2, footerMidY + 1);

  // Host Label & Name (bounded cleanly before stats pill)
  const hostTextX = innerX + 68;
  const hostMaxW = Math.max(120, statsX - hostTextX - 20);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#657384";
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillText("HOSTED BY", hostTextX, footerMidY - 12);
  ctx.fillStyle = "#17324d";
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText(
    truncateLine(ctx, event.host_name || "Event Host", hostMaxW),
    hostTextX,
    footerMidY + 14
  );

  ctx.restore(); // end card clip

  // 7. Bottom Brand Link Strip (safely centered & truncated)
  const cleanLink = getEventShareUrl(event.id).replace(/^https?:\/\//, "");
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillStyle = "#cbd8e6";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const footerLine = truncateLine(ctx, `View details & directions • ${cleanLink}`, width - padX * 2);
  ctx.fillText(footerLine, width / 2, height - footerReserve / 2);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.96);
  });
}
