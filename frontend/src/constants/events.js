export const CATEGORIES = [
  "Community",
  "Cultural & Religious",
  "Music & Concerts",
  "Food & Drink",
  "Arts & Theater",
  "Sports & Outdoors",
  "Workshops & Talks",
  "Parties & Social",
  "Tech & Business",
  "Other",
];

export const DEFAULT_USER_COORDS = {
  lat: 18.5204,
  lng: 73.8567,
  label: "Default area",
};

function envNumber(key, fallback) {
  const raw = import.meta.env[key];
  if (raw === undefined || raw === null || raw === "") return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

// Initial hyperparameter defaults from frontend/.env (overridden live by backend /config)
export const FREE_RADIUS_METERS = envNumber("VITE_FREE_TIER_RADIUS_METERS", 200);
export const PRO_RADIUS_METERS = envNumber("VITE_PRO_TIER_RADIUS_METERS", 1000);
export const FREE_MAX_ACTIVE_EVENTS = envNumber("VITE_FREE_TIER_MAX_ACTIVE_EVENTS", 3);
export const PRO_ORIGINAL_PRICE_INR = envNumber("VITE_PRO_ORIGINAL_PRICE_INR", 100);
export const PRO_OFFER_PRICE_INR = envNumber("VITE_PRO_OFFER_PRICE_INR", 0);
export const AREA_CLUSTER_DIAMETER_METERS = envNumber(
  "VITE_AREA_CLUSTER_DIAMETER_METERS",
  20
);
export const MAX_EVENTS_IN_20M_AREA = envNumber("VITE_MAX_EVENTS_IN_AREA_CLUSTER", 5);
export const ENDED_EVENT_GRACE_HOURS = envNumber("VITE_ENDED_EVENT_GRACE_HOURS", 3);
export const STARTING_SOON_THRESHOLD_MINUTES = envNumber(
  "VITE_STARTING_SOON_THRESHOLD_MINUTES",
  45
);
export const HOST_DELETE_WINDOW_MINUTES = envNumber(
  "VITE_HOST_DELETE_WINDOW_MINUTES",
  30
);
export const MAX_BANNER_SIZE_MB = envNumber("VITE_MAX_BANNER_SIZE_MB", 5);

export const DEFAULT_APP_CONFIG = {
  free_tier_radius_meters: FREE_RADIUS_METERS,
  pro_tier_radius_meters: PRO_RADIUS_METERS,
  free_tier_max_active_events: FREE_MAX_ACTIVE_EVENTS,
  pro_original_price_inr: PRO_ORIGINAL_PRICE_INR,
  pro_offer_price_inr: PRO_OFFER_PRICE_INR,
  area_cluster_diameter_meters: AREA_CLUSTER_DIAMETER_METERS,
  max_events_in_area_cluster: MAX_EVENTS_IN_20M_AREA,
  ended_event_grace_hours: ENDED_EVENT_GRACE_HOURS,
  starting_soon_threshold_minutes: STARTING_SOON_THRESHOLD_MINUTES,
  host_delete_window_minutes: HOST_DELETE_WINDOW_MINUTES,
  max_banner_size_mb: MAX_BANNER_SIZE_MB,
};

/**
 * Floor a value down to the nearest multiple of 10 (e.g., 134 -> 130, 333 -> 330).
 */
export function floorToNearestTen(value) {
  return Math.max(10, Math.floor(value / 10) * 10);
}

/**
 * Compute dynamic [1/3 area, 2/3 area, max area] radius choices from Pro max radius,
 * flooring 1/3 and 2/3 down to the nearest multiple of 10.
 */
export function getProRadiusOptions(maxRadiusMeters = PRO_RADIUS_METERS) {
  const maxR = Math.max(30, Number(maxRadiusMeters) || PRO_RADIUS_METERS);
  const oneThird = floorToNearestTen(maxR / 3);
  const twoThirds = floorToNearestTen((maxR * 2) / 3);
  return Array.from(new Set([oneThird, twoThirds, maxR])).sort((a, b) => a - b);
}

export function formatRadiusLabel(meters) {
  const m = Number(meters) || 0;
  if (m >= 1000) {
    const km = m / 1000;
    return `${Number.isInteger(km) ? km : Number(km.toFixed(2))} km`;
  }
  return `${Math.round(m)}m`;
}

export function buildPlanComparison(config = DEFAULT_APP_CONFIG) {
  const freeRadiusText = formatRadiusLabel(config.free_tier_radius_meters);
  const proRadiusText = formatRadiusLabel(config.pro_tier_radius_meters);
  const proSteps = getProRadiusOptions(config.pro_tier_radius_meters)
    .map(formatRadiusLabel)
    .join(" / ");

  return [
    {
      feature: "Nearby Event Discovery Radius",
      free: `Up to ${freeRadiusText}`,
      paid: `Up to ${proRadiusText}`,
    },
    {
      feature: "Explore Any Neighborhood / Pin New Area on Map",
      free: false,
      paid: "Search or pin any spot on map",
    },
    {
      feature: `Adjustable Radar Steps (${proSteps})`,
      free: false,
      paid: true,
    },
    {
      feature: "View Your Own Hosted Events",
      free: true,
      paid: true,
    },
    {
      feature: "Active Hosted Events Simultaneously",
      free: `Up to ${config.free_tier_max_active_events} active events`,
      paid: "Unlimited active events",
    },
    {
      feature: "ImageKit Event Cover Banner Uploads",
      free: true,
      paid: true,
    },
    {
      feature: "Pro Host Badge & Highlighted Map Pins",
      free: false,
      paid: true,
    },
    {
      feature: "Live Event Analytics (Views, Interested, Shares)",
      free: "Public counts",
      paid: "Full Host Insights Dashboard",
    },
    {
      feature: "Shareable Event Cards (WhatsApp & Instagram)",
      free: "Post & Story Cards",
      paid: "Post (4:5) + Story (9:16) HD Cards",
    },
  ];
}
