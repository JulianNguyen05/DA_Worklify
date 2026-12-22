package com.worklify.domain.application.repository;
import com.worklify.domain.application.model.Application;
import com.worklify.domain.application.model.ApplicationStatus;
import com.worklify.domain.common.DomainPage;
import com.worklify.domain.common.DomainPageable;
import java.util.Optional;
public interface ApplicationRepository {
    Application save(Application application);
    Optional<Application> findById(Long id);
    /** Đơn vào một tin, mới nhất trước; không gồm đơn ứng viên đã rút (NTD không thấy). */
    DomainPage<Application> findByJobId(Long jobId, DomainPageable pageable);
    DomainPage<Application> findByCandidateId(Long candidateId, DomainPageable pageable);
    /** Đơn gần nhất của ứng viên vào một tin (kể cả đã rút / bị từ chối). */
    Optional<Application> findLatestByCandidateIdAndJobId(Long candidateId, Long jobId);
    /** Số đơn ứng viên đã nộp vào một tin, tính cả đơn đã rút. */
    int countByCandidateIdAndJobId(Long candidateId, Long jobId);
    /**
     * Rút đơn: chỉ ghi khi đơn trong DB vẫn PENDING (NTD vừa xem cùng lúc thì không rút được).
     * false = đơn đã đổi trạng thái.
     */
    boolean withdrawIfPending(Long applicationId, java.time.LocalDateTime now);
    /** Ứng viên (id người dùng) có đơn chưa rút vào một tin bất kỳ của công ty này không. */
    boolean existsByCandidateIdAndCompanyId(Long candidateId, Long companyId);
    /** Tổng số đơn, không gồm đơn đã rút (khớp số nhà tuyển dụng thấy). */
    long countAll();
    long countByStatus(ApplicationStatus status);
    /** Thời điểm nộp của các đơn từ `since` trở đi (dùng cho biểu đồ hoạt động ở dashboard admin). */
    java.util.List<java.time.LocalDateTime> findAppliedAtSince(java.time.LocalDateTime since);
    java.util.List<Application> findByCvId(Long cvId);
    /** Gỡ CV khỏi mọi đơn đang trỏ tới nó (gọi trước khi xoá CV; DB không nhất thiết có ON DELETE SET NULL). */
    void detachCv(Long cvId);
    /**
     * Ghi trạng thái mới (status, note, thời điểm) của đơn chỉ khi trong DB đơn vẫn đang ở `expected`.
     * false = đã có người đổi trước (hai tab / hai người bấm cùng lúc).
     */
    boolean updateStatusIfCurrent(Application application, ApplicationStatus expected);
    /** Số đơn theo trạng thái trên mọi tin của một công ty (không gồm đơn đã rút). */
    java.util.Map<ApplicationStatus, Long> countByCompanyIdGroupByStatus(Long companyId);
    /** Đơn vào mọi tin của một công ty, mới nhất trước (không gồm đơn đã rút). */
    DomainPage<Application> findByCompanyId(Long companyId, DomainPageable pageable);
    /** Số đơn của từng tin (không gồm đơn đã rút); tin chưa có đơn không có trong Map. */
    java.util.Map<Long, Long> countByJobIds(java.util.Collection<Long> jobIds);
}