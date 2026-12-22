package com.worklify.domain.job.model;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Danh sách lĩnh vực cố định của tin tuyển dụng (giá trị lưu ở cột job_postings.industry, giữ nguyên
 * tiếng Việt; frontend chỉ dịch lúc hiển thị). Phải khớp {@code JOB_INDUSTRIES} ở frontend
 * ({@code components/shared/jobLabels.js}). Lĩnh vực của công ty vẫn là chữ tự do nên
 * {@link #fromCompanyIndustry} quy đổi gần đúng khi điền mặc định cho tin cũ / tin chưa chọn lĩnh vực.
 */
public final class JobIndustry {

    public static final List<String> VALUES = List.of(
            "Công nghệ thông tin",
            "Tài chính - Ngân hàng",
            "Kế toán - Kiểm toán",
            "Kinh doanh - Bán hàng",
            "Marketing - Truyền thông",
            "Thiết kế - Sáng tạo",
            "Nhân sự - Hành chính",
            "Sản xuất - Kỹ thuật",
            "Xây dựng - Bất động sản",
            "Logistics - Vận tải",
            "Y tế - Dược phẩm",
            "Giáo dục - Đào tạo",
            "Du lịch - Khách sạn",
            "Năng lượng",
            "Khác");

    /** Từ khoá (đã bỏ dấu, chữ thường) trong lĩnh vực công ty → lĩnh vực của tin. Xét theo thứ tự. */
    private static final List<Map.Entry<String, String>> COMPANY_ALIASES = List.of(
            Map.entry("fintech", "Tài chính - Ngân hàng"),
            Map.entry("ngan hang", "Tài chính - Ngân hàng"),
            Map.entry("tai chinh", "Tài chính - Ngân hàng"),
            Map.entry("bao hiem", "Tài chính - Ngân hàng"),
            Map.entry("ke toan", "Kế toán - Kiểm toán"),
            Map.entry("kiem toan", "Kế toán - Kiểm toán"),
            Map.entry("cong nghe", "Công nghệ thông tin"),
            Map.entry("phan mem", "Công nghệ thông tin"),
            Map.entry("cntt", "Công nghệ thông tin"),
            Map.entry("thuong mai dien tu", "Kinh doanh - Bán hàng"),
            Map.entry("ban le", "Kinh doanh - Bán hàng"),
            Map.entry("kinh doanh", "Kinh doanh - Bán hàng"),
            Map.entry("marketing", "Marketing - Truyền thông"),
            Map.entry("truyen thong", "Marketing - Truyền thông"),
            Map.entry("quang cao", "Marketing - Truyền thông"),
            Map.entry("thiet ke", "Thiết kế - Sáng tạo"),
            Map.entry("nhan su", "Nhân sự - Hành chính"),
            Map.entry("san xuat", "Sản xuất - Kỹ thuật"),
            Map.entry("ky thuat", "Sản xuất - Kỹ thuật"),
            Map.entry("xay dung", "Xây dựng - Bất động sản"),
            Map.entry("bat dong san", "Xây dựng - Bất động sản"),
            Map.entry("logistics", "Logistics - Vận tải"),
            Map.entry("van tai", "Logistics - Vận tải"),
            Map.entry("y te", "Y tế - Dược phẩm"),
            Map.entry("duoc", "Y tế - Dược phẩm"),
            Map.entry("giao duc", "Giáo dục - Đào tạo"),
            Map.entry("dao tao", "Giáo dục - Đào tạo"),
            Map.entry("du lich", "Du lịch - Khách sạn"),
            Map.entry("khach san", "Du lịch - Khách sạn"),
            Map.entry("nang luong", "Năng lượng"));

    private JobIndustry() {
    }

    /** Giá trị hợp lệ (đã bỏ khoảng trắng thừa) hoặc null nếu để trống; sai danh sách → 400. */
    public static String normalize(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.strip();
        return VALUES.stream().filter(v -> v.equalsIgnoreCase(trimmed)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Lĩnh vực không hợp lệ, vui lòng chọn trong danh sách."));
    }

    /** Lĩnh vực của tin suy ra từ lĩnh vực (chữ tự do) của công ty; không đoán được thì null. */
    public static String fromCompanyIndustry(String companyIndustry) {
        if (companyIndustry == null || companyIndustry.isBlank()) {
            return null;
        }
        String trimmed = companyIndustry.strip();
        for (String v : VALUES) {
            if (v.equalsIgnoreCase(trimmed)) {
                return v;
            }
        }
        String plain = stripAccents(trimmed);
        return COMPANY_ALIASES.stream().filter(e -> plain.contains(e.getKey())).map(Map.Entry::getValue)
                .findFirst().orElse(null);
    }

    private static String stripAccents(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
    }
}
