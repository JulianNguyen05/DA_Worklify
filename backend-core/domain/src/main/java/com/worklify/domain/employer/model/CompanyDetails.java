package com.worklify.domain.employer.model;

import java.time.Year;
import java.util.List;

/**
 * Thông tin chung của doanh nghiệp (đều không bắt buộc): lĩnh vực, quy mô nhân sự, năm thành lập, trụ sở.
 * Chuỗi rỗng được coi như chưa nhập (null) để so sánh thay đổi không bị lệch giữa "" và null.
 */
public record CompanyDetails(String industry, String companySize, Integer foundedYear, String address) {

    /** Các mức quy mô cho phép (giao diện hiển thị đúng các giá trị này). */
    public static final List<String> COMPANY_SIZES = List.of("1-9", "10-49", "50-99", "100-499", "500-999", "1000+");

    public static final CompanyDetails EMPTY = new CompanyDetails(null, null, null, null);

    public CompanyDetails {
        industry = blankToNull(industry);
        companySize = blankToNull(companySize);
        address = blankToNull(address);
        if (industry != null && industry.length() > 100) {
            throw new IllegalArgumentException("Lĩnh vực tối đa 100 ký tự.");
        }
        if (address != null && address.length() > 255) {
            throw new IllegalArgumentException("Địa chỉ trụ sở tối đa 255 ký tự.");
        }
        if (companySize != null && !COMPANY_SIZES.contains(companySize)) {
            throw new IllegalArgumentException("Quy mô công ty không hợp lệ.");
        }
        if (foundedYear != null && (foundedYear < 1800 || foundedYear > Year.now().getValue())) {
            throw new IllegalArgumentException("Năm thành lập không hợp lệ.");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
