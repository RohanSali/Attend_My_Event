import { api } from "./api";

export const eventsService = {
  getEvents: ({ category, lat, lng, radiusM } = {}) => {
    const params = new URLSearchParams();
    if (category && category !== "All categories") {
      params.set("category", category);
    }
    if (lat !== undefined && lat !== null && lng !== undefined && lng !== null) {
      params.set("lat", String(lat));
      params.set("lng", String(lng));
    }
    if (radiusM !== undefined && radiusM !== null) {
      params.set("radius_m", String(radiusM));
    }
    const qs = params.toString();
    return api.get(`/events${qs ? `?${qs}` : ""}`);
  },
  checkAreaDensity: (lat, lng, excludeEventId) => {
    const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    if (excludeEventId) params.set("exclude_event_id", excludeEventId);
    return api.get(`/events/area-check?${params.toString()}`);
  },
  getMyEvents: () => api.get("/events/mine"),
  getEvent: (id) => api.get(`/events/${id}`),
  createEvent: (data) => api.post("/events", data),
  updateEvent: (id, data) => api.patch(`/events/${id}`, data),
  cancelEvent: (id) => api.post(`/events/${id}/cancel`, {}),
  deleteEvent: (id) => api.delete(`/events/${id}`),
  recordView: (id) => api.post(`/events/${id}/view`, {}),
  recordShare: (id) => api.post(`/events/${id}/share`, {}),
  toggleInterested: (id) => api.post(`/events/${id}/interested`, {}),
};
