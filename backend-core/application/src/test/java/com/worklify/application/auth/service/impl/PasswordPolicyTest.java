package com.worklify.application.auth.service.impl;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PasswordPolicyTest {

    @Test
    void acceptsDemoPassword() {
        assertThatCode(() -> PasswordPolicy.check("Demo@123456", "lan.tran@demo.worklify.test")).doesNotThrowAnyException();
    }

    @Test
    void rejectsShortPassword() {
        assertThatThrownBy(() -> PasswordPolicy.check("abc123", "a@b.vn")).hasMessageContaining("ít nhất 8");
    }

    @Test
    void needsLettersAndDigits() {
        assertThatThrownBy(() -> PasswordPolicy.check("12345678", "a@b.vn")).hasMessageContaining("chữ và số");
        assertThatThrownBy(() -> PasswordPolicy.check("abcdefgh", "a@b.vn")).hasMessageContaining("chữ và số");
    }

    @Test
    void mustNotContainEmailName() {
        assertThatThrownBy(() -> PasswordPolicy.check("Lantran2024", "lantran@x.vn")).hasMessageContaining("email");
    }
}
