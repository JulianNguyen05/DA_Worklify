package com.worklify.domain.auth.repository;
import com.worklify.domain.auth.model.User;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;

import java.util.Optional;
public interface UserRepository {
    User save(User user);
    Optional<User> findById(Long id);
    /** Người dùng theo id, một truy vấn cho cả trang. Danh sách rỗng → map rỗng, không truy vấn. */
    java.util.Map<Long, User> findAllByIds(java.util.Collection<Long> ids);
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    /**
     * Khoá dòng của người dùng tới hết transaction, để các thao tác "đọc rồi ghi" của cùng một người (thanh toán, đếm hạn mức)
     * chạy lần lượt. Phải là câu truy vấn ĐẦU TIÊN của transaction: MySQL (REPEATABLE READ) chốt ảnh dữ liệu ở lần đọc đầu,
     * đọc trước rồi mới khoá thì vẫn thấy số liệu cũ.
     */
    void lockById(Long id);
    void lockByEmail(String email);
    long count();
    long countByRole(com.worklify.domain.auth.model.Role role);
    DomainPage<User> findAll(DomainPageable pageable);

    /** Danh sách cho admin: lọc theo vai trò (null = tất cả) và từ khoá trong email / họ tên ứng viên / tên công ty. */
    DomainPage<User> search(String keyword, com.worklify.domain.auth.model.Role role, DomainPageable pageable);
}