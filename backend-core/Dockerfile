# Stage 1: Build (dùng Maven trong image vì thư mục .mvn/ của Maven Wrapper không được commit)
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder

WORKDIR /app

COPY pom.xml .
COPY domain/pom.xml domain/
COPY application/pom.xml application/
COPY infrastructure/pom.xml infrastructure/
COPY api/pom.xml api/

# Copy source code
COPY domain/src domain/src
COPY application/src application/src
COPY infrastructure/src infrastructure/src
COPY api/src api/src

# Build toàn bộ project; thư mục ~/.m2 được cache giữa các lần build nên không tải lại thư viện
RUN --mount=type=cache,target=/root/.m2 mvn -B -q clean package -DskipTests

### Stage 2: Runtime
# Debian/Ubuntu (jammy) thay cho Alpine: Playwright cần Chromium + glibc để xuất CV ra PDF
# (mở trang /cv-print của frontend). Alpine không chạy được, CV tạo trên Worklify sẽ không có file PDF.
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Chromium cài ở thư mục chung để user không root dùng được
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

### Tạo user không root; /app/uploads tạo sẵn để volume uploads (docker-compose gốc) nhận quyền của user spring
RUN groupadd --system spring && useradd --system --gid spring --no-create-home spring \
    && mkdir -p /app/uploads

COPY --chown=spring:spring --from=builder /app/api/target/api-*.jar app.jar

### Cài Chromium + thư viện hệ thống đúng phiên bản Playwright trong jar (gọi CLI của Playwright qua
# PropertiesLauncher vì thư viện nằm trong fat jar). wget dùng cho healthcheck trong docker-compose.
RUN apt-get update \
    && apt-get install -y --no-install-recommends wget fonts-noto-core \
    && java -Dloader.main=com.microsoft.playwright.CLI -cp app.jar \
         org.springframework.boot.loader.launch.PropertiesLauncher install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/* /tmp/* \
    && chown -R spring:spring /app /ms-playwright

# Thay Times New Roman/Arial/Roboto bằng Noto (đủ dấu tiếng Việt) khi Chromium render CV
COPY fontconfig-cv.conf /etc/fonts/local.conf

### Chuyển sang user spring SAU KHI đã cài đặt và cấp quyền
USER spring

### Run - Chạy trực tiếp file jar
ENTRYPOINT ["java", "-jar", "app.jar"]
