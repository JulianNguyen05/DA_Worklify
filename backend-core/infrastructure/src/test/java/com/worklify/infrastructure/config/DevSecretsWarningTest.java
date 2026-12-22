package com.worklify.infrastructure.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DevSecretsWarningTest {

    @Test
    void baoCaoBiMatMacDinhDangDung() {
        assertThat(DevSecretsWarning.defaultsInUse(ProductionSecretsCheck.DEV_DEFAULT_KEY,
                ProductionSecretsCheck.DEV_DEFAULT_JWT_SECRET)).containsExactly("JWT_SECRET", "INTERNAL_API_KEY");
        assertThat(DevSecretsWarning.defaultsInUse("khoa-rieng-dai-hon-24-ky-tu-abc", "")).containsExactly("JWT_SECRET");
    }

    @Test
    void khongCanhBaoKhiDaDatBiMatRieng() {
        assertThat(DevSecretsWarning.defaultsInUse("khoa-rieng-dai-hon-24-ky-tu-abc",
                "bWF0LWtoYXUtcmllbmctcmF0LWRhaS1kZS1raS1qd3QtMzItYnl0ZQ==")).isEmpty();
    }
}
