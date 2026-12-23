# ==============================================================================
# Stage 1: Compile Java Source Code
# ==============================================================================
FROM eclipse-temurin:21-jdk AS builder

WORKDIR /build

COPY src/Main.java ./src/Main.java
RUN mkdir -p /build/out && javac -encoding UTF-8 -d /build/out src/Main.java

# ==============================================================================
# Stage 2: Lightweight Java Runtime Image
# ==============================================================================
FROM eclipse-temurin:21-jre

WORKDIR /app

# Copy compiled Java bytecode and frontend static files
COPY --from=builder /build/out/Main.class ./Main.class
COPY web/ ./web/

# Runtime configuration
ENV PORT=8082
ENV DEPLOYMENT_MODE="Docker Container"
ENV CONTAINER_NAME="autobuild-container"

EXPOSE 8082

# Start the Java server (prints AutoBuild banner and serves the frontend)
CMD ["java", "Main"]
