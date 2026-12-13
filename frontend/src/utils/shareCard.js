import { formatEventRange } from "./date";
import { getStatusLabel } from "./eventStatus";

export function getEventShareUrl(eventId) {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/event/${eventId}`;
}

export function buildProfessionalShareMessage(event) {
  const url = getEventShareUrl(event.id);
  const when = formatEventRange(event.start_at, event.end_at);
  const venueLine = event.address_text
    ? `${event.venue_name} — ${event.address_text}`
    : event.venue_name;

  const cleanExcerpt = (event.description || "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .trim()
    .slice(0, 160);

  const lines = [
    `You're invited to *${event.title}*!`,
    "",
    `When: ${when}`,
    `Where: ${venueLine}`,
    `Category: ${event.category || "Community"}`,
    `Hosted by: ${event.host_name || "Event Host"}`,
  ];

  if (cleanExcerpt) {
    lines.push("", `${cleanExcerpt}${event.description.length > 160 ? "..." : ""}`);
  }

  lines.push(
    "",
    "View full details, live status & directions on AttendMyEvent:",
    url
  );

  return lines.join("\n");
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\.*$/, "")}...`;
  }
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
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

/**
 * Render a crisp, predesigned high-resolution event invitation card as a PNG Blob.
 * format: "post" (1080x1350 Instagram 4:5) | "story" (1080x1920 Instagram/WhatsApp Story 9:16)
 */
export async function generateEventCardBlob(event, format = "post") {
  const isStory = format === "story";
  const width = 1080;
  const height = isStory ? 1920 : 1350;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // 1. Background Deep Navy Gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, "#17324d");
  bgGrad.addColorStop(0.55, "#1f496a");
  bgGrad.addColorStop(1, "#12263b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative circles matching AttendMyEvent visual identity
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(width - 120, 140, 260, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(110, height - 160, 310, 0, Math.PI * 2);
  ctx.stroke();

  // 2. Top Brand Header
  const padX = 76;
  const topY = isStory ? 120 : 72;

  // Logo icon box
  drawRoundedRect(ctx, padX, topY, 54, 54, 14);
  ctx.fillStyle = "#2f6f96";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 36px Inter, system-ui, sans-serif";
  ctx.fillText("a", padX + 16, topY + 39);

  // Wordmark
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 30px Inter, system-ui, sans-serif";
  ctx.fillText("attend", padX + 72, topY + 37);
  const w1 = ctx.measureText("attend").width;
  ctx.fillStyle = "#8bc4e4";
  ctx.font = "500 30px Inter, system-ui, sans-serif";
  ctx.fillText("my", padX + 72 + w1, topY + 37);
  const w2 = ctx.measureText("my").width;
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 30px Inter, system-ui, sans-serif";
  ctx.fillText("event", padX + 72 + w1 + w2, topY + 37);

  // Invitation Tag
  ctx.fillStyle = "rgba(244, 163, 64, 0.18)";
  drawRoundedRect(ctx, width - padX - 240, topY + 6, 240, 42, 21);
  ctx.fill();
  ctx.fillStyle = "#ffc46f";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.fillText("EVENT INVITATION", width - padX - 204, topY + 33);

  // 3. Main White Elevated Card
  const cardX = padX;
  const cardY = topY + (isStory ? 110 : 88);
  const cardW = width - padX * 2;
  const cardH = height - cardY - (isStory ? 180 : 120);

  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.28)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();

  // Clip inside card
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.clip();

  // 4. Cover Banner or Styled Header Band
  const bannerH = isStory ? 560 : 410;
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
    // Subtle bottom gradient scrim on banner
    const scrim = ctx.createLinearGradient(0, cardY + bannerH - 160, 0, cardY + bannerH);
    scrim.addColorStop(0, "rgba(23, 50, 77, 0)");
    scrim.addColorStop(1, "rgba(23, 50, 77, 0.65)");
    ctx.fillStyle = scrim;
    ctx.fillRect(cardX, cardY + bannerH - 160, cardW, 160);
  } else {
    const fallbackGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + bannerH);
    fallbackGrad.addColorStop(0, "#24577a");
    fallbackGrad.addColorStop(1, "#2f6f96");
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(cardX, cardY, cardW, bannerH);

    // Subtle amber accent bar
    ctx.fillStyle = "#f4a340";
    ctx.fillRect(cardX, cardY + bannerH - 8, cardW, 8);

    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.font = "800 120px Inter, system-ui, sans-serif";
    ctx.fillText((event.category || "EVENT").toUpperCase().slice(0, 10), cardX + 48, cardY + bannerH - 50);
  }

  // Category & Status Pills on top of banner
  const pillY = cardY + 34;
  ctx.font = "700 20px Inter, system-ui, sans-serif";
  const catLabel = (event.category || "Community").toUpperCase();
  const catW = ctx.measureText(catLabel).width + 44;
  drawRoundedRect(ctx, cardX + 36, pillY, catW, 44, 22);
  ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
  ctx.fill();
  ctx.fillStyle = "#17324d";
  ctx.fillText(catLabel, cardX + 58, pillY + 29);

  const statusText = getStatusLabel(event).toUpperCase();
  const stW = ctx.measureText(statusText).width + 44;
  drawRoundedRect(ctx, cardX + cardW - 36 - stW, pillY, stW, 44, 22);
  ctx.fillStyle = "#f4a340";
  ctx.fill();
  ctx.fillStyle = "#17324d";
  ctx.fillText(statusText, cardX + cardW - 36 - stW + 22, pillY + 29);

  // 5. Card Body Typography
  let cursorY = cardY + bannerH + 64;
  const innerX = cardX + 52;
  const innerW = cardW - 104;

  // Title
  ctx.fillStyle = "#17324d";
  ctx.font = "800 48px Inter, system-ui, sans-serif";
  const titleLines = wrapCanvasText(ctx, event.title, innerW, 2);
  for (const line of titleLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += 60;
  }
  cursorY += 20;

  // Info Box: When & Where
  const infoBoxH = 210;
  drawRoundedRect(ctx, innerX, cursorY, innerW, infoBoxH, 20);
  ctx.fillStyle = "#f6f8fb";
  ctx.fill();
  ctx.strokeStyle = "#dce3ea";
  ctx.lineWidth = 2;
  ctx.stroke();

  // When
  ctx.fillStyle = "#657384";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.fillText("DATE & TIME", innerX + 32, cursorY + 46);
  ctx.fillStyle = "#17324d";
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  const whenLines = wrapCanvasText(ctx, formatEventRange(event.start_at, event.end_at), innerW - 64, 1);
  ctx.fillText(whenLines[0] || "", innerX + 32, cursorY + 84);

  // Divider inside info box
  ctx.strokeStyle = "#e2e8f0";
  ctx.beginPath();
  ctx.moveTo(innerX + 32, cursorY + 108);
  ctx.lineTo(innerX + innerW - 32, cursorY + 108);
  ctx.stroke();

  // Where
  ctx.fillStyle = "#657384";
  ctx.font = "700 18px Inter, system-ui, sans-serif";
  ctx.fillText("VENUE", innerX + 32, cursorY + 144);
  ctx.fillStyle = "#17324d";
  ctx.font = "700 26px Inter, system-ui, sans-serif";
  const venueLines = wrapCanvasText(ctx, event.venue_name || "Location pinned on map", innerW - 64, 1);
  ctx.fillText(venueLines[0] || "", innerX + 32, cursorY + 182);

  cursorY += infoBoxH + 38;

  // Description preview (especially spacious in Story format)
  const desc = (event.description || "").replace(/\*\*/g, "").replace(/\*/g, "").trim();
  if (desc) {
    ctx.fillStyle = "#52677b";
    ctx.font = "400 25px Inter, system-ui, sans-serif";
    const descLines = wrapCanvasText(ctx, desc, innerW, isStory ? 5 : 3);
    for (const dLine of descLines) {
      ctx.fillText(dLine, innerX, cursorY);
      cursorY += 36;
    }
  }

  // Bottom bar inside card: Host + Public Engagement
  const bottomBarY = cardY + cardH - 110;
  ctx.strokeStyle = "#eef2f6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, bottomBarY);
  ctx.lineTo(innerX + innerW, bottomBarY);
  ctx.stroke();

  // Host avatar circle
  ctx.fillStyle = "#2f6f96";
  ctx.beginPath();
  ctx.arc(innerX + 26, bottomBarY + 54, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 24px Inter, system-ui, sans-serif";
  ctx.fillText((event.host_name || "H").charAt(0).toUpperCase(), innerX + 18, bottomBarY + 63);

  ctx.fillStyle = "#657384";
  ctx.font = "600 17px Inter, system-ui, sans-serif";
  ctx.fillText("HOSTED BY", innerX + 68, bottomBarY + 46);
  ctx.fillStyle = "#17324d";
  ctx.font = "700 24px Inter, system-ui, sans-serif";
  ctx.fillText((event.host_name || "Event Host").slice(0, 26), innerX + 68, bottomBarY + 75);

  // Public stats on right
  const statsText = `${event.interested_count || 0} Interested  •  ${event.views_count || 0} Views`;
  ctx.fillStyle = "#2f6f96";
  ctx.font = "700 20px Inter, system-ui, sans-serif";
  const stWidth = ctx.measureText(statsText).width;
  ctx.fillText(statsText, innerX + innerW - stWidth, bottomBarY + 62);

  ctx.restore();

  // 6. Footer URL strip below card
  const footerText = `Discover & navigate at ${getEventShareUrl(event.id).replace(/^https?:\/\//, "")}`;
  ctx.fillStyle = "#d1dce6";
  ctx.font = "600 22px Inter, system-ui, sans-serif";
  const fWidth = ctx.measureText(footerText).width;
  ctx.fillText(footerText, (width - fWidth) / 2, height - (isStory ? 84 : 52));

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.96);
  });
}
