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
}
