import { api } from "./api";

export const geocodeService = {
  search: async (query, coords) => {
    const trimmed = (query || "").trim();
    if (trimmed.length < 2) return [];
    const params = new URLSearchParams({ q: trimmed, limit: "6" });
    if (coords?.lat !== undefined && coords?.lng !== undefined) {
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
    }
    try {
      return await api.get(`/geocode/search?${params.toString()}`);
    } catch {
      return [];
    }
  },
  reverse: async (lat, lng) => {
    try {
      const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
      return await api.get(`/geocode/reverse?${params.toString()}`);
    } catch {
      return null;
    }
  },
};
