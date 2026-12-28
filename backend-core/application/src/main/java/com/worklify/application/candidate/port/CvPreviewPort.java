package com.worklify.application.candidate.port;

import java.util.Optional;

/** Vẽ trang PDF thành ảnh JPEG: ảnh xem trước trong danh sách và xem CV ngay trong trang. */
public interface CvPreviewPort {

    /** @return ảnh nhỏ của trang đầu; rỗng nếu PDF hỏng, có mật khẩu hoặc máy chủ đang bận vẽ */
    Optional<byte[]> renderFirstPage(byte[] pdf);

    /**
     * @param page số trang, tính từ 1
     * @return ảnh đủ nét để đọc; rỗng như trên hoặc khi không có trang này
     */
    Optional<Page> renderPage(byte[] pdf, int page);

    record Page(byte[] image, int totalPages) {
    }
}
