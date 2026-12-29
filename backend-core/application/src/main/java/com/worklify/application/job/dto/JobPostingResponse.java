package com.worklify.application.job.dto;

import com.worklify.domain.job.model.JobStatus;
import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class JobPostingResponse {
    private Long id;
    private Long companyId;
    private String title;
    private String description;
    private String requirements;
    private String salaryRange;
    private Integer salaryMin;
    private Integer salaryMax;
    private String location;
    private String workType;
    private String industry;
    private JobStatus status;
    // Lý do admin từ chối lần gần nhất (null nếu chưa từng bị từ chối hoặc đã được duyệt)
    private String rejectionReason;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
    private String companyName;
    private String logoUrl;
    // Trang công khai của công ty mở được (công ty đang chờ duyệt lại sau khi sửa hồ sơ thì trang tạm ẩn, tin vẫn hiện)
    private boolean companyPageAvailable;
    // Tin đang mở và còn hạn nộp (ứng viên nộp được)
    private boolean openForApplications;
    // Số đơn nhận được (không gồm đơn đã rút); chỉ có ở danh sách tin của chủ doanh nghiệp, nơi khác là null
    private Long applicationCount;
}
