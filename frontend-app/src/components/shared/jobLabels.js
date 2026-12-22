import { tx } from "@/i18n";

/**
 * Nhãn hình thức làm việc dùng chung cho mọi trang (trước đây chép ở 9 nơi với tên khác nhau:
 * "Thực tập" / "Thực tập sinh", "Từ xa" / "Làm từ xa" / "Làm việc từ xa").
 */
export const WORK_TYPE_LABEL = {
  FULL_TIME: tx("Toàn thời gian"),
  PART_TIME: tx("Bán thời gian"),
  INTERNSHIP: tx("Thực tập"),
  REMOTE: tx("Làm từ xa"),
};

export const workTypeLabel = (type) => WORK_TYPE_LABEL[type] || type || "";
