package com.worklify.authztest;

import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;

/**
 * Cấu hình riêng cho test phân quyền: nằm ngoài package com.worklify.api để @WebMvcTest không lấy
 * WorklifyApplication (quét toàn bộ com.worklify + bật JPA, cần DB). Các class cần dùng được @Import trong test.
 */
@SpringBootConfiguration
@EnableAutoConfiguration
public class AuthzTestApp {
}
