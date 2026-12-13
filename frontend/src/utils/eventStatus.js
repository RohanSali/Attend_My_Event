import {
  ENDED_EVENT_GRACE_HOURS,
  HOST_DELETE_WINDOW_MINUTES,
  STARTING_SOON_THRESHOLD_MINUTES,
} from "../constants/events";

/**
 * Returns remaining whole minutes a host can still delete their event,
 * or 0 if the delete window (default 30 min after listing) has expired.
 */
export function getRemainingHostDeleteMinutes(
  event,
  windowMinutes = HOST_DELETE_WINDOW_MINUTES,
  nowMs = Date.now()
) {
  if (!event?.created_at) return 0;
  const createdMs = new Date(event.created_at).getTime();
  if (Number.isNaN(createdMs)) return 0;
  const remainingMs = createdMs + windowMinutes * 60 * 1000 - nowMs;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / (60 * 1000));
}

export function isExpiredAfter3Hours(
  event,
  nowMs = Date.now(),
  graceHours = ENDED_EVENT_GRACE_HOURS
) {
  if (!event?.end_at) return false;
  const end = new Date(event.end_at).getTime();
  if (Number.isNaN(end)) return false;
  return nowMs > end + graceHours * 60 * 60 * 1000;
}

export function getEventStatus(
  event,
  nowMs = Date.now(),
  startingSoonMinutes = STARTING_SOON_THRESHOLD_MINUTES
) {
  if (!event) return "unknown";
  if (event.status === "cancelled") return "cancelled";
  if (event.status === "draft") return "draft";

  const start = new Date(event.start_at).getTime();
  const end = new Date(event.end_at).getTime();

  if (Number.isNaN(start) || Number.isNaN(end)) return "upcoming";

  const thresholdMs = startingSoonMinutes * 60 * 1000;
  if (nowMs >= end) return "ended";
  if (nowMs >= start && nowMs < end) return "live";
  if (start > nowMs && start - nowMs <= thresholdMs) return "starting_soon";
  return "upcoming";
}

export function getStatusLabel(event, nowMs = Date.now()) {
  const status = getEventStatus(event, nowMs);
  const start = new Date(event.start_at).getTime();

  switch (status) {
    case "live":
      return "LIVE";
    case "starting_soon": {
      const diffMins = Math.max(1, Math.round((start - nowMs) / (60 * 1000)));
      return `In ${diffMins}m`;
    }
    case "upcoming": {
      const diffHours = Math.max(1, Math.round((start - nowMs) / (60 * 60 * 1000)));
      if (diffHours < 24) {
        return `In ${diffHours}h`;
      }
      const diffDays = Math.round(diffHours / 24);
      return `In ${diffDays}d`;
    }
    case "ended":
      return "Ended";
    case "cancelled":
      return "Cancelled";
    case "draft":
      return "Draft";
    default:
      return "Upcoming";
  }
}

export function getStatusBadgeClasses(status) {
  switch (status) {
    case "live":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "starting_soon":
      return "bg-amber-50 text-amber-800 border-amber-200";
    case "upcoming":
      return "bg-[#e8f2f8] text-[#24577a] border-[#c8dfed]";
    case "ended":
      return "bg-slate-100 text-slate-500 border-slate-200";
    case "cancelled":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "draft":
      return "bg-zinc-100 text-zinc-600 border-zinc-200";
    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
}

export function getStatusMarkerTheme(status) {
  switch (status) {
    case "live":
      return {
        bg: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
        solid: "#10b981",
        pulse: "rgba(16, 185, 129, 0.55)",
      };
    case "starting_soon":
      return {
        bg: "linear-gradient(135deg, #d97706 0%, #f4a340 100%)",
        solid: "#f4a340",
        pulse: "rgba(244, 163, 64, 0.5)",
      };
    case "upcoming":
      return {
        bg: "linear-gradient(135deg, #17324d 0%, #2f6f96 100%)",
        solid: "#2f6f96",
        pulse: null,
      };
    case "ended":
      return {
        bg: "linear-gradient(135deg, #64748b 0%, #94a3b8 100%)",
        solid: "#94a3b8",
        pulse: null,
      };
    case "cancelled":
      return {
        bg: "linear-gradient(135deg, #9f1239 0%, #c43d4b 100%)",
        solid: "#c43d4b",
        pulse: null,
      };
    default:
      return {
        bg: "linear-gradient(135deg, #17324d 0%, #2f6f96 100%)",
        solid: "#2f6f96",
        pulse: null,
      };
  }
}

export function getCategoryIconSvg(category) {
  const cat = (category || "").toLowerCase();
  if (cat.includes("music") || cat.includes("concert")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
  }
  if (cat.includes("food") || cat.includes("drink")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
  }
  if (cat.includes("cultural") || cat.includes("religious")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`;
  }
  if (cat.includes("sport") || cat.includes("outdoor")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>`;
  }
  if (cat.includes("art") || cat.includes("theater")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`;
  }
  if (cat.includes("workshop") || cat.includes("talk")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
  }
  if (cat.includes("part") || cat.includes("social")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>`;
  }
  if (cat.includes("tech") || cat.includes("business")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="12" x="3" y="4" rx="2"/><line x1="2" x2="22" y1="20" y2="20"/></svg>`;
  }
  if (cat.includes("community")) {
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
  }
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
}
