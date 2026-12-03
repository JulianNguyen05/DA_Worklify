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
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

### Tạo user không root VÀ cấp quyền sở hữu thư mục /app cho user spring
# /app/uploads tạo sẵn để volume uploads (docker-compose gốc) nhận quyền của user spring
RUN addgroup -S spring && adduser -S spring -G spring && mkdir -p /app/uploads && chown -R spring:spring /app

### Chuyển sang user spring SAU KHI đã cấp quyền
USER spring

### Copy jar từ module api, thêm cờ --chown=spring:spring để user có quyền với file jar
COPY --chown=spring:spring --from=builder /app/api/target/api-*.jar app.jar

### Run - Chạy trực tiếp file jar
ENTRYPOINT ["java", "-jar", "app.jar"]