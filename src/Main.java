import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.Executors;

/**
 * AutoBuild - Automated Java Application Build and Deployment
 * Using Jenkins, GitHub, and Docker.
 *
 * - Prints the required AutoBuild console banner on startup.
 * - Serves the modern DevOps status frontend from web/ on port 8082 (or PORT env var).
 * - When AUTOBUILD_TEST_MODE=true, prints the banner and exits 0 (used in Jenkins Stage 4).
 */
public class Main {

    private static final Instant START_TIME = Instant.now();
    private static final DateTimeFormatter TIME_FMT =
            DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private static Path webRoot;
    private static int serverPort;
    private static String deploymentMode;
    private static String buildNumber;
    private static String containerName;

    public static void main(String[] args) throws IOException {
        deploymentMode = envOrDefault("DEPLOYMENT_MODE", "Docker Container");
        buildNumber = envOrDefault("BUILD_NUMBER", "Local");
        containerName = envOrDefault("CONTAINER_NAME", "autobuild-container");
        serverPort = parsePort(System.getenv("PORT"), 8082);

        printBanner();

        // Short-exit mode used by Jenkins Stage 4 (Application Testing)
        if ("true".equalsIgnoreCase(System.getenv("AUTOBUILD_TEST_MODE"))) {
            return;
        }

        webRoot = resolveWebRoot();

        HttpServer server = HttpServer.create(new InetSocketAddress(serverPort), 0);
        server.createContext("/api/health", Main::handleHealth);
        server.createContext("/api/status", Main::handleStatus);
        server.createContext("/", Main::handleStatic);
        server.setExecutor(Executors.newFixedThreadPool(8));
        server.start();

        System.out.println();
        System.out.println("Frontend URL: http://localhost:" + serverPort);
        System.out.println("Web Root    : " + webRoot);
        System.out.flush();
    }

    private static void printBanner() {
        System.out.println("Welcome to AutoBuild DevOps Project!");
        System.out.println();
        System.out.println("Application: AutoBuild");
        System.out.println("Status: Successfully Running");
        System.out.println("Deployment: " + deploymentMode);
        System.out.flush();
    }

    private static void handleHealth(HttpExchange exchange) throws IOException {
        String json = "{\"status\":\"UP\",\"application\":\"AutoBuild\"}";
        sendResponse(exchange, 200, json, "application/json; charset=utf-8");
    }

    private static void handleStatus(HttpExchange exchange) throws IOException {
        long uptimeSeconds = Duration.between(START_TIME, Instant.now()).getSeconds();
        String now = LocalDateTime.now().format(TIME_FMT);

        String json = "{"
                + "\"welcome\":" + jsonString("Welcome to AutoBuild DevOps Project!") + ","
                + "\"application\":" + jsonString("AutoBuild") + ","
                + "\"status\":" + jsonString("Successfully Running") + ","
                + "\"deployment\":" + jsonString(deploymentMode) + ","
                + "\"containerName\":" + jsonString(containerName) + ","
                + "\"imageName\":" + jsonString("autobuild-app") + ","
                + "\"buildNumber\":" + jsonString(buildNumber) + ","
                + "\"port\":" + serverPort + ","
                + "\"uptimeSeconds\":" + uptimeSeconds + ","
                + "\"serverTime\":" + jsonString(now) + ","
                + "\"javaVersion\":" + jsonString(System.getProperty("java.version")) + ","
                + "\"osName\":" + jsonString(System.getProperty("os.name")) + ","
                + "\"stages\":["
                + jsonString("Stage 1: Pipeline Initialization") + ","
                + jsonString("Stage 2: GitHub Source Code Checkout") + ","
                + jsonString("Stage 3: Java Application Compilation") + ","
                + jsonString("Stage 4: Application Testing") + ","
                + jsonString("Stage 5: Docker Image Creation") + ","
                + jsonString("Stage 6: Docker Container Execution") + ","
                + jsonString("Stage 7: Deployment Verification") + ","
                + jsonString("Stage 8: Pipeline Completion")
                + "]"
                + "}";
        sendResponse(exchange, 200, json, "application/json; charset=utf-8");
    }

    private static void handleStatic(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod().toUpperCase();
        if (!"GET".equals(method) && !"HEAD".equals(method)) {
            sendResponse(exchange, 405, "Method Not Allowed", "text/plain; charset=utf-8");
            return;
        }

        String rawPath = exchange.getRequestURI().getPath();
        if (rawPath == null || rawPath.isEmpty() || "/".equals(rawPath)) {
            rawPath = "/index.html";
        }
        String decoded = URLDecoder.decode(rawPath, StandardCharsets.UTF_8);
        Path target = webRoot.resolve(decoded.startsWith("/") ? decoded.substring(1) : decoded)
                .toAbsolutePath().normalize();

        // Prevent path traversal outside web/
        if (!target.startsWith(webRoot)) {
            sendResponse(exchange, 403, "Forbidden", "text/plain; charset=utf-8");
            return;
        }
        if (Files.isDirectory(target)) {
            target = target.resolve("index.html");
        }
        if (!Files.exists(target) || !Files.isRegularFile(target)) {
            sendResponse(exchange, 404, "Not Found: " + decoded, "text/plain; charset=utf-8");
            return;
        }

        byte[] content = Files.readAllBytes(target);
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", contentTypeFor(target.getFileName().toString()));
        headers.set("Cache-Control", "no-store");
        headers.set("X-Content-Type-Options", "nosniff");

        if ("HEAD".equals(method)) {
            exchange.sendResponseHeaders(200, -1);
            return;
        }
        exchange.sendResponseHeaders(200, content.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(content);
        }
    }

    private static String contentTypeFor(String name) {
        String lower = name.toLowerCase();
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private static void sendResponse(HttpExchange exchange, int code, String body, String type)
            throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", type);
        headers.set("Cache-Control", "no-store");
        headers.set("X-Content-Type-Options", "nosniff");
        exchange.sendResponseHeaders(code, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static Path resolveWebRoot() {
        Path cwd = Paths.get("").toAbsolutePath().normalize();
        if (Files.isDirectory(cwd.resolve("web"))) {
            return cwd.resolve("web");
        }
        if (cwd.getParent() != null && Files.isDirectory(cwd.getParent().resolve("web"))) {
            return cwd.getParent().resolve("web");
        }
        return cwd.resolve("web");
    }

    private static String envOrDefault(String key, String fallback) {
        String val = System.getenv(key);
        return (val == null || val.trim().isEmpty()) ? fallback : val.trim();
    }

    private static int parsePort(String val, int fallback) {
        if (val == null || val.trim().isEmpty()) return fallback;
        try {
            return Integer.parseInt(val.trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }

    private static String jsonString(String value) {
        if (value == null) return "null";
        StringBuilder sb = new StringBuilder("\"");
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default: sb.append(c);
            }
        }
        return sb.append("\"").toString();
    }
}
