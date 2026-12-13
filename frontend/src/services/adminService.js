import { api } from "./api";

export const adminService = {
  getStats: () => api.get("/admin/stats"),
  listEvents: ({ search, category, status, month, basis } = {}) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (category && category !== "All categories") params.set("category", category);
    if (status && status !== "all") params.set("status", status);
    if (month && month !== "all") params.set("month", month);
    if (basis) params.set("basis", basis);
    const qs = params.toString();
    return api.get(`/admin/events${qs ? `?${qs}` : ""}`);
  },
  createEvent: (data) => api.post("/admin/events", data),
  updateEvent: (id, data) => api.patch(`/admin/events/${id}`, data),
  deleteEvent: (id) => api.delete(`/admin/events/${id}`),
  previewMonthlyDelete: (month, basis = "start_at") =>
    api.get(
      `/admin/events/bulk/month/preview?month=${encodeURIComponent(month)}&basis=${encodeURIComponent(basis)}`
    ),
  deleteMonthlyEvents: (month, basis = "start_at") =>
    api.delete(
      `/admin/events/bulk/month?month=${encodeURIComponent(month)}&basis=${encodeURIComponent(basis)}`
    ),
};
