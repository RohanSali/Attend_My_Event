import { api } from "./api";

export const uploadService = {
  uploadBanner: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.postFormData("/uploads/banner", formData);
  },
  deleteBanner: (fileId) =>
    api.delete(`/uploads/banner/${encodeURIComponent(fileId)}`),
};
