package com.worklify.application.admin.dto;

import java.util.Locale;

/**
 * Giá trị {@code action} khi admin kiểm duyệt tin hoặc doanh nghiệp. Chỉ nhận APPROVED/REJECTED
 * (chấp nhận cả APPROVE/REJECT); giá trị khác bị từ chối với 400, không âm thầm coi là "từ chối".
 */
public final class ModerationAction {

    private ModerationAction() {
    }

    /** true = duyệt, false = từ chối; giá trị lạ → IllegalArgumentException (400). */
    public static boolean isApprove(String action) {
        String value = action == null ? "" : action.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case "APPROVED", "APPROVE" -> true;
            case "REJECTED", "REJECT" -> false;
            default -> throw new IllegalArgumentException("Hành động kiểm duyệt phải là APPROVED hoặc REJECTED.");
        };
    }
}
