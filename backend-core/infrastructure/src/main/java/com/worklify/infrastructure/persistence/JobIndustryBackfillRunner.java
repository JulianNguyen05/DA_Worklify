package com.worklify.infrastructure.persistence;

import com.worklify.domain.job.model.JobIndustry;
import com.worklify.domain.job.model.JobStatus;
import com.worklify.infrastructure.persistence.entity.CompanyProfileJpaEntity;
import com.worklify.infrastructure.persistence.repository.CompanyProfileJpaRepository;
import com.worklify.infrastructure.persistence.repository.JobPostingJpaRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Khi khởi động (giống JobSalaryBackfillRunner), cho các tin tạo trước khi có cột mới:
 * <ul>
 *   <li>industry: lấy theo lĩnh vực của công ty ({@link JobIndustry#fromCompanyIndustry}); không quy đổi được thì để trống.</li>
 *   <li>approved_at: tin đang ACTIVE chắc chắn đã được duyệt, lấy mốc tạo tin. Tin đã đóng từ trước không rõ
 *       từng được duyệt chưa nên để trống: mở lại sẽ phải chờ duyệt.</li>
 * </ul>
 * Chạy lại nhiều lần không sao.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JobIndustryBackfillRunner implements ApplicationRunner {

    private final JobPostingJpaRepository jobRepository;
    private final CompanyProfileJpaRepository companyRepository;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int approved = jobRepository.backfillApprovedAt(JobStatus.ACTIVE);
        if (approved > 0) {
            log.info("Đã ghi mốc duyệt cho {} tin đang hiển thị", approved);
        }

        var jobs = jobRepository.findByIndustryIsNull();
        if (jobs.isEmpty()) {
            return;
        }
        Map<Long, CompanyProfileJpaEntity> companies = companyRepository.findAllById(
                        jobs.stream().map(j -> j.getCompanyId()).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(CompanyProfileJpaEntity::getId, Function.identity()));
        int updated = 0;
        for (var job : jobs) {
            CompanyProfileJpaEntity company = companies.get(job.getCompanyId());
            String industry = company == null ? null : JobIndustry.fromCompanyIndustry(company.getIndustry());
            if (industry != null) {
                job.setIndustry(industry);
                updated++;
            }
        }
        if (updated > 0) {
            log.info("Đã điền lĩnh vực theo công ty cho {} tin tuyển dụng cũ", updated);
        }
    }
}
