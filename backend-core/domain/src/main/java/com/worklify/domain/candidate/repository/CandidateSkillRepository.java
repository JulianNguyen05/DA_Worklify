package com.worklify.domain.candidate.repository;

import com.worklify.domain.candidate.model.CandidateSkill;
import java.util.List;
import java.util.Optional;

public interface CandidateSkillRepository {
    CandidateSkill save(CandidateSkill candidateSkill);
    List<CandidateSkill> findByCandidateId(Long candidateId);

    /** candidateId → tên kỹ năng (theo thứ tự hiển thị), một truy vấn cho cả trang kết quả tìm kiếm. */
    java.util.Map<Long, List<String>> findSkillNamesByCandidateIds(java.util.Collection<Long> candidateIds);
    Optional<CandidateSkill> findByCandidateIdAndSkillId(Long candidateId, Long skillId);
    void deleteByCandidateIdAndSkillId(Long candidateId, Long skillId);
    void deleteByCandidateId(Long candidateId);
    boolean existsBySkillId(Long skillId);
    long countBySkillId(Long skillId);

    /** Số hồ sơ dùng từng kỹ năng, một truy vấn; kỹ năng chưa ai dùng thì không có trong Map. */
    java.util.Map<Long, Long> countAllBySkill();
    List<CandidateSkill> findBySkillId(Long skillId);
    List<CandidateSkill> saveAll(List<CandidateSkill> candidateSkills);
}