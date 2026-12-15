package com.worklify.infrastructure.persistence.adapter;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LikePatternsTest {

    @Test
    void blankKeywordMeansNoFilter() {
        assertThat(LikePatterns.contains(null)).isNull();
        assertThat(LikePatterns.contains("   ")).isNull();
    }

    @Test
    void escapesWildcardsAndLowercases() {
        assertThat(LikePatterns.contains(" Java ")).isEqualTo("%java%");
        assertThat(LikePatterns.contains("100%")).isEqualTo("%100!%%");
        assertThat(LikePatterns.contains("a_b!")).isEqualTo("%a!_b!!%");
    }
}
