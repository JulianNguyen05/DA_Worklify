package com.worklify.application.matching;

import com.worklify.application.candidate.dto.ExperienceResponse;
import com.worklify.application.matching.service.impl.MatchInputs;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class YearsOfExperienceTest {

    private static ExperienceResponse job(String from, String to) {
        return ExperienceResponse.builder().startDate(LocalDate.parse(from))
                .endDate(to == null ? null : LocalDate.parse(to)).isCurrent(to == null).build();
    }

    @Test
    void viecSongSongKhongCongTrung() {
        assertThat(MatchInputs.totalYearsOfExperience(List.of(
                job("2022-01-01", "2024-01-01"), job("2022-01-01", "2024-01-01"), job("2022-06-01", "2023-06-01")))).isEqualTo(2.0);
        // Chồng một phần: 01/2022 - 01/2025
        assertThat(MatchInputs.totalYearsOfExperience(List.of(
                job("2023-01-01", "2025-01-01"), job("2022-01-01", "2024-01-01")))).isEqualTo(3.0);
    }

    @Test
    void viecNoiTiepVanCongDu() {
        assertThat(MatchInputs.totalYearsOfExperience(List.of(
                job("2022-01-01", "2023-01-01"), job("2020-01-01", "2021-01-01")))).isEqualTo(2.0);
        assertThat(MatchInputs.totalYearsOfExperience(List.of(
                job(LocalDate.now().minusYears(4).toString(), null), job(LocalDate.now().minusYears(1).toString(), null)))).isEqualTo(4.0);
        assertThat(MatchInputs.totalYearsOfExperience(List.of())).isZero();
        assertThat(MatchInputs.totalYearsOfExperience(null)).isZero();
    }
}
