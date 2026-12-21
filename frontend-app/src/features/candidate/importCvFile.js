// src/features/candidate/importCvFile.js
/**
 * Nhập CV từ một file bất kỳ để mở trình tạo CV đã điền sẵn (CVManagerPage, CVTemplatesPage):
 *   - PDF có dữ liệu CV ẩn (tải từ Worklify, hoặc trình tạo CV khác kèm JSON) -> khôi phục chính xác
 *     qua /cvs/import-digital-pdf.
 *   - Còn lại (PDF thường, PDF scan, ảnh) -> backend-ml đọc nội dung qua /cvs/extract
 *     (bộ luật, OCR nếu cần, nhờ AI đọc thêm khi bộ luật đọc được ít hoặc khi người dùng chọn).
 */
import candidateService from "./candidateService";
import mapImportedCvJson, { UnrecognizedCvJsonError } from "@/components/cv-builder/shared/mapExternalCvJson";
import mapParsedCvToCvData, { buildParsedCvNotice } from "@/components/cv-builder/shared/mapParsedCvToCvData";

export const CV_FILE_ACCEPT = "application/pdf,.pdf,image/png,image/jpeg,image/webp";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

const isPdf = (file) => file?.type === "application/pdf" || /\.pdf$/i.test(file?.name || "");

export const isAcceptedCvFile = (file) => Boolean(file) && (isPdf(file) || IMAGE_TYPES.includes(file.type));

/**
 * @param {number} userId
 * @param {File} file PDF hoặc ảnh (PNG/JPG/WEBP)
 * @param {{ useAi?: boolean }} options useAi: luôn nhờ AI đọc kỹ (chậm, 1-2 phút)
 * @returns {Promise<{ data: object, notice: object|null, source: "embedded" | "parsed" }>}
 */
export const importCvFile = async (userId, file, { useAi = false } = {}) => {
  if (isPdf(file)) {
    try {
      const response = await candidateService.importDigitalPdf(userId, file);
      const { data, notice } = mapImportedCvJson(response.data);
      return { data, notice, source: "embedded" };
    } catch (err) {
      // 422: PDF không có dữ liệu CV ẩn (hoặc dữ liệu hỏng/không nhận ra) -> đọc nội dung như CV thường.
      // Lỗi khác (chưa đăng nhập, file quá lớn...) thì báo luôn.
      if (err?.response?.status !== 422 && !(err instanceof UnrecognizedCvJsonError)) throw err;
    }
  }
  const response = await candidateService.extractCv(userId, file, useAi ? "on" : "auto");
  const parsedCv = response.data;
  return { data: mapParsedCvToCvData(parsedCv), notice: buildParsedCvNotice(parsedCv), source: "parsed" };
};

export default importCvFile;
