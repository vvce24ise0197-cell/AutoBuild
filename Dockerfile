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

# Copy only the compiled Java bytecode into the runtime image
COPY --from=builder /build/out/Main.class ./Main.class

# Keep container running so `docker ps` shows it as Up during demos
ENV AUTOBUILD_KEEP_ALIVE=true

# Execute the Java application when the container starts
CMD ["java", "Main"]
