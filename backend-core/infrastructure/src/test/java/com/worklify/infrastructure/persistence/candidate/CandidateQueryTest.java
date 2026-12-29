package com.worklify.infrastructure.persistence.candidate;

import com.worklify.domain.auth.model.Role;
import com.worklify.domain.auth.model.UserStatus;
import com.worklify.domain.employer.model.VerificationStatus;
import com.worklify.infrastructure.persistence.entity.*;
import com.worklify.infrastructure.persistence.repository.CandidateProfileJpaRepository;
import com.worklify.infrastructure.persistence.repository.CandidateSkillJpaRepository;
import com.worklify.infrastructure.persistence.repository.CompanyProfileJpaRepository;
import com.worklify.infrastructure.persistence.repository.LanguageJpaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Chạy JPQL thật trên H2: tìm ứng viên, đếm lượt dùng danh mục, công ty bị ẩn. */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:candidate;MODE=MySQL",
        "spring.jpa.hibernate.ddl-auto=create-drop"})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class CandidateQueryTest {

    @Configuration
    @EnableAutoConfiguration
    @EntityScan(basePackageClasses = UserJpaEntity.class)
    @EnableJpaRepositories(basePackageClasses = CandidateProfileJpaRepository.class, includeFilters =
            @ComponentScan.Filter(type = FilterType.ASSIGNABLE_TYPE, classes = {CandidateProfileJpaRepository.class,
                    CandidateSkillJpaRepository.class, LanguageJpaRepository.class, CompanyProfileJpaRepository.class}),
            considerNestedRepositories = false)
    static class Config {
    }

    @Autowired TestEntityManager em;
    @Autowired CandidateProfileJpaRepository candidates;
    @Autowired CandidateSkillJpaRepository skills;
    @Autowired LanguageJpaRepository languages;
    @Autowired CompanyProfileJpaRepository companies;

    private Long user(String email, Role role, UserStatus status) {
        return em.persist(UserJpaEntity.builder().email(email).password("x").role(role).status(status).build()).getId();
    }

    private Long candidate(String email, String headline, String summary, UserStatus status) {
        return em.persist(CandidateProfileJpaEntity.builder().userId(user(email, Role.CANDIDATE, status))
                .fullName(email).headline(headline).summary(summary).build()).getId();
    }

    @Test
    void timUngVienTheoChucDanh() {
        Long flutter = candidate("a@x.test", "Mobile Developer - Flutter", "Làm app", UserStatus.ACTIVE);
        candidate("b@x.test", "Kế toán", "Sổ sách", UserStatus.ACTIVE);
        candidate("c@x.test", "Mobile Developer", null, UserStatus.BANNED);

        assertThat(candidates.searchCandidates("%mobile developer%", PageRequest.of(0, 10)).getContent())
                .extracting(CandidateProfileJpaEntity::getId).containsExactly(flutter);
    }

    @Test
    void demLuotDungKyNangMotTruyVan() {
        Long a = candidate("a@x.test", null, null, UserStatus.ACTIVE);
        Long b = candidate("b@x.test", null, null, UserStatus.ACTIVE);
        for (long[] row : new long[][]{{a, 1}, {b, 1}, {a, 2}}) {
            em.persist(CandidateSkillJpaEntity.builder().candidateId(row[0]).skillId(row[1]).build());
        }
        assertThat(skills.countAllBySkill()).extracting(r -> r[0] + "=" + r[1]).containsExactlyInAnyOrder("1=2", "2=1");
        assertThat(languages.countAllByLanguage()).isEmpty();
    }

    @Test
    void congTyBiTuChoiHoacChuBiKhoaThiAn() {
        Long ok = company("ok@x.test", VerificationStatus.PENDING, UserStatus.ACTIVE);
        Long rejected = company("rejected@x.test", VerificationStatus.REJECTED, UserStatus.ACTIVE);
        Long banned = company("banned@x.test", VerificationStatus.APPROVED, UserStatus.BANNED);
        assertThat(companies.findHiddenFromPublic(List.of(ok, rejected, banned))).containsExactlyInAnyOrder(rejected, banned);
    }

    private Long company(String email, VerificationStatus status, UserStatus owner) {
        return em.persist(CompanyProfileJpaEntity.builder().userId(user(email, Role.EMPLOYER, owner)).companyName(email)
                .verificationStatus(status).build()).getId();
    }
}
