package com.worklify.infrastructure.persistence.repository;

import com.worklify.domain.referencedata.model.SuggestionStatus;
import com.worklify.domain.referencedata.model.SuggestionType;
import com.worklify.infrastructure.persistence.entity.ReferenceValueSuggestionJpaEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReferenceValueSuggestionJpaRepository extends JpaRepository<ReferenceValueSuggestionJpaEntity, Long> {

    List<ReferenceValueSuggestionJpaEntity> findByStatus(SuggestionStatus status);

    List<ReferenceValueSuggestionJpaEntity> findByType(String type);

    /** Đề xuất do người dùng gửi đầu tiên hoặc được gộp vào (bảng người đề xuất). */
    @Query("SELECT s FROM ReferenceValueSuggestionJpaEntity s WHERE s.requestedByUserId = :userId " +
            "OR s.id IN (SELECT r.suggestionId FROM ReferenceValueSuggestionRequesterJpaEntity r WHERE r.userId = :userId) " +
            "ORDER BY s.createdAt DESC")
    List<ReferenceValueSuggestionJpaEntity> findAllForRequester(@Param("userId") Long userId);

    /** Có thể có nhiều dòng trùng từ dữ liệu cũ (trước khi gộp) — lấy dòng cũ nhất. */
    @Query("SELECT s FROM ReferenceValueSuggestionJpaEntity s WHERE s.status = :status AND s.requestType = :requestType " +
            "AND UPPER(s.type) = UPPER(:type) AND LOWER(TRIM(s.name)) = LOWER(TRIM(:name)) ORDER BY s.createdAt ASC, s.id ASC")
    List<ReferenceValueSuggestionJpaEntity> findMatching(@Param("status") SuggestionStatus status,
                                                         @Param("requestType") SuggestionType requestType,
                                                         @Param("type") String type,
                                                         @Param("name") String name);
}
