import { useEffect, useState } from 'react';
import axiosClient from '../../services/axiosClient';

/**
 * File CV (PDF, ảnh xem trước) không phục vụ công khai qua /uploads mà phải đọc qua /files/cv/{id}
 * kèm token (chủ CV, nhà tuyển dụng có đơn dùng CV đó, admin). Vì thẻ <a>/<img> không gửi được token,
 * file được tải về dạng blob rồi tạo object URL.
 */
const cvFileService = {
  fetchCvPdf: async (cvId) => {
    const response = await axiosClient.get(`/files/cv/${cvId}`, { responseType: 'blob' });
    return response.data;
  },

  fetchCvThumbnail: async (cvId) => {
    const response = await axiosClient.get(`/files/cv/${cvId}/thumbnail`, { responseType: 'blob' });
    return response.data;
  },

  /** Một trang CV dạng ảnh, tính từ 1. */
  fetchCvPage: async (cvId, page) => {
    const response = await axiosClient.get(`/files/cv/${cvId}/pages/${page}`, { responseType: 'blob' });
    return { blob: response.data, totalPages: Number(response.headers['x-total-pages']) || 1 };
  },

  /** Mở PDF ở tab mới. Tab được mở ngay lúc bấm (tránh bị chặn popup), tải xong mới gán địa chỉ. */
  openCvPdf: async (cvId) => {
    const tab = window.open('', '_blank');
    try {
      const blob = await cvFileService.fetchCvPdf(cvId);
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      if (tab) tab.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      if (tab) tab.close();
      throw err;
    }
  },
};

/**
 * Object URL của ảnh xem trước CV; null khi chưa có ảnh hoặc tải lỗi.
 * `version` đổi (vd. đường dẫn ảnh sau khi lưu lại CV) thì tải lại.
 */
export function useCvThumbnail(cvId, version) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    if (!cvId || !version) {
      setUrl(null);
      return undefined;
    }
    let objectUrl = null;
    let cancelled = false;
    cvFileService.fetchCvThumbnail(cvId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => { if (!cancelled) setUrl(null); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [cvId, version]);

  return url;
}

export default cvFileService;
