package com.worklify.infrastructure.config;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class ProductionSecretsCheckTest {

    @Test
    void rejectsMissingShortOrDefaultKey() {
        assertThatThrownBy(() -> ProductionSecretsCheck.check(null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ProductionSecretsCheck.check("short")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ProductionSecretsCheck.check(ProductionSecretsCheck.DEV_DEFAULT_KEY))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void acceptsLongRandomKey() {
        assertThatCode(() -> ProductionSecretsCheck.check("k3J9x-Qw7vT2pL0sZr8mYc4nB")).doesNotThrowAnyException();
    }

    @Test
    void rejectsMissingDefaultShortOrInvalidJwtSecret() {
        assertThatThrownBy(() -> ProductionSecretsCheck.checkJwtSecret(null)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ProductionSecretsCheck.checkJwtSecret(ProductionSecretsCheck.DEV_DEFAULT_JWT_SECRET))
                .isInstanceOf(IllegalStateException.class);
        // 16 byte: quá ngắn cho HS256
        assertThatThrownBy(() -> ProductionSecretsCheck.checkJwtSecret("AAAAAAAAAAAAAAAAAAAAAA=="))
                .isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ProductionSecretsCheck.checkJwtSecret("không-phải-base64!!"))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void acceptsLongRandomJwtSecret() {
        String secret = java.util.Base64.getEncoder().encodeToString(new byte[48]).replace('A', 'Q');
        assertThatCode(() -> ProductionSecretsCheck.checkJwtSecret(secret)).doesNotThrowAnyException();
    }
}
