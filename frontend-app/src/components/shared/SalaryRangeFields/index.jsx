// Hàm dùng chung cho mức lương tin tuyển dụng (triệu VNĐ/tháng). Backend dùng salaryMin/salaryMax
// cho bộ lọc lương; giao diện nhập nằm ở components/job-form/JobPostingForm.
import { tx } from "@/i18n";

/** '' → null, chuỗi số → số nguyên (để gửi JSON đúng kiểu Integer). */
export const toSalaryNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n) : null;
};

/** Kiểm tra nhanh phía client, trả về thông báo lỗi hoặc null. */
export const validateSalaryRange = ({ salaryMin, salaryMax }) => {
  const min = toSalaryNumber(salaryMin);
  const max = toSalaryNumber(salaryMax);
  if ((min !== null && min < 0) || (max !== null && max < 0)) return tx("Mức lương không được âm.");
  if (min !== null && max !== null && min > max) return tx("Lương tối thiểu không được lớn hơn lương tối đa.");
  return null;
};
