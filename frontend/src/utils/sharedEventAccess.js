const UNLOCKED_SHARED_EVENTS_KEY = "ame_unlocked_shared_events";
const MAX_UNLOCKED_EVENTS = 10;

export function getUnlockedSharedEventIds() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(UNLOCKED_SHARED_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === "string" && id.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export function rememberUnlockedSharedEvent(eventId) {
  if (typeof window === "undefined" || !eventId) return;
  try {
    const current = getUnlockedSharedEventIds().filter((id) => id !== eventId);
    const updated = [eventId, ...current].slice(0, MAX_UNLOCKED_EVENTS);
    window.sessionStorage.setItem(
      UNLOCKED_SHARED_EVENTS_KEY,
      JSON.stringify(updated)
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function removeUnlockedSharedEvent(eventId) {
  if (typeof window === "undefined" || !eventId) return;
  try {
    const updated = getUnlockedSharedEventIds().filter((id) => id !== eventId);
    window.sessionStorage.setItem(
      UNLOCKED_SHARED_EVENTS_KEY,
      JSON.stringify(updated)
    );
  } catch {
    // Ignore
  }
}
