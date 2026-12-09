package com.worklify.infrastructure.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import org.springframework.core.io.Resource;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Set;
import java.nio.file.Paths;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${application.frontend.url:http://localhost:3000}")
    private String frontendUrl;
    @Value("${application.storage.local.upload-dir:./uploads}")
    private String uploadDir;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(frontendUrl)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Authorization", "Content-Type", "X-Requested-With", "Accept")
                .allowCredentials(true)
                .maxAge(3600);
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path uploadPath = Paths.get(uploadDir).toAbsolutePath().normalize();
        String uploadLocation = uploadPath.toUri().toString();

        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(uploadLocation)
                .resourceChain(false)
                .addResolver(new PublicUploadResolver(uploadPath));
    }

    /**
     * Chỉ phục vụ công khai logo, avatar, ảnh tin... File CV (PDF, ảnh xem trước) có thông tin cá nhân và tên
     * đoán được, nên đọc qua /api/v1/files/cv/{id} (kiểm tra quyền). So sánh trên đường dẫn thật của file
     * (toRealPath) để không lách được bằng chữ hoa, dấu chấm cuối tên thư mục trên Windows...
     */
    static final class PublicUploadResolver extends PathResourceResolver {
        static final Set<String> PRIVATE_DIRS = Set.of("cv", "cv_digital_pdf", "cv_digital_pdfs", "cv_thumbnails");
        private final Path root;

        PublicUploadResolver(Path root) {
            this.root = root;
        }

        @Override
        protected Resource getResource(String resourcePath, Resource location) throws IOException {
            Resource resource = super.getResource(resourcePath, location);
            if (resource == null) {
                return null;
            }
            Path real = resource.getFile().toPath().toRealPath();
            Path realRoot = root.toRealPath();
            if (!real.startsWith(realRoot) || real.equals(realRoot)) {
                return null;
            }
            String top = realRoot.relativize(real).getName(0).toString().toLowerCase(Locale.ROOT);
            return PRIVATE_DIRS.contains(top) ? null : resource;
        }
    }
}