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

# Tách riêng thư viện Playwright: bước cài Chromium bên dưới chỉ phụ thuộc các file này, nên sửa code
# không phải tải lại Chromium (chỉ chạy lại khi đổi phiên bản Playwright)
RUN mkdir /playwright-cli && cd /playwright-cli \
    && unzip -q -j /app/api/target/api-*.jar 'BOOT-INF/lib/playwright-*.jar' 'BOOT-INF/lib/driver-*.jar' 'BOOT-INF/lib/gson-*.jar'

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

### Cài Chromium + thư viện hệ thống đúng phiên bản Playwright trong jar. Đặt TRƯỚC bước chép app.jar để
# được cache giữa các lần build. wget dùng cho healthcheck trong docker-compose.
COPY --from=builder /playwright-cli /playwright-cli
RUN apt-get update \
    && apt-get install -y --no-install-recommends wget fonts-noto-core \
    && java -cp '/playwright-cli/*' com.microsoft.playwright.CLI install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/* /tmp/* /playwright-cli \
    && chown -R spring:spring /app /ms-playwright

# Chromium đã có sẵn trong image. Thiếu biến này thì lần chạy đầu Playwright tải thêm Firefox và WebKit,
# CV tạo trong vài phút đầu chưa có file PDF. Đặt SAU bước cài vì lệnh install cũng đọc biến này.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1

# Thay Times New Roman/Arial/Roboto bằng Noto (đủ dấu tiếng Việt) khi Chromium render CV
COPY fontconfig-cv.conf /etc/fonts/local.conf

COPY --chown=spring:spring --from=builder /app/api/target/api-*.jar app.jar

### Chuyển sang user spring SAU KHI đã cài đặt và cấp quyền
USER spring

### Run - Chạy trực tiếp file jar
ENTRYPOINT ["java", "-jar", "app.jar"]
