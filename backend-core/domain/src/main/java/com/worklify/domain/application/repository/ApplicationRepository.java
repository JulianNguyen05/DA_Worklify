package com.worklify.domain.application.repository;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import java.util.Optional;
public interface ApplicationRepository {
    Application save(Application application);
    Optional<Application> findById(Long id);
    DomainPage<Application> findByJobId(Long jobId, DomainPageable pageable);
    DomainPage<Application> findByCandidateId(Long candidateId, DomainPageable pageable);
    boolean existsByCandidateIdAndJobId(Long candidateId, Long jobId);
    /** Ứng viên (id người dùng) đã từng nộp đơn vào một tin bất kỳ của công ty này chưa. */
    boolean existsByCandidateIdAndCompanyId(Long candidateId, Long companyId);
    long countAll();
    long countByStatus(ApplicationStatus status);
    /** Thời điểm nộp của các đơn từ `since` trở đi (dùng cho biểu đồ hoạt động ở dashboard admin). */
    java.util.List<java.time.LocalDateTime> findAppliedAtSince(java.time.LocalDateTime since);
    void delete(Application application);
    java.util.List<Application> findByCvId(Long cvId);
    /** Gỡ CV khỏi mọi đơn đang trỏ tới nó (gọi trước khi xoá CV; DB không nhất thiết có ON DELETE SET NULL). */
    void detachCv(Long cvId);
    /**
     * Ghi trạng thái mới (status, note, thời điểm) của đơn chỉ khi trong DB đơn vẫn đang ở `expected`.
     * false = đã có người đổi trước (hai tab / hai người bấm cùng lúc).
     */
    boolean updateStatusIfCurrent(Application application, ApplicationStatus expected);
    /** Số đơn theo trạng thái trên mọi tin của một công ty. */
    java.util.Map<ApplicationStatus, Long> countByCompanyIdGroupByStatus(Long companyId);
    /** Đơn vào mọi tin của một công ty, mới nhất trước. */
    DomainPage<Application> findByCompanyId(Long companyId, DomainPageable pageable);
}