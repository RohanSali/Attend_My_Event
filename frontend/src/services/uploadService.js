import { api } from "./api";

export const uploadService = {
  getStatus: () => api.get("/uploads/status"),
  uploadBanner: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.postFormData("/uploads/banner", formData);
  },
};
