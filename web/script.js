/* ==========================================================================
   AutoBuild — Live DevOps Dashboard Frontend Controller
   Fetches real backend telemetry from:
     - GET http://localhost:8082/api/health
     - GET http://localhost:8082/api/status
   Auto-refreshes every 10 seconds with graceful error handling.
   ========================================================================== */

const API_BASE = window.location.origin.startsWith("http")
    ? window.location.origin
    : "http://localhost:8082";

const STATUS_URL = `${API_BASE}/api/status`;
const HEALTH_URL = `${API_BASE}/api/health`;
const REFRESH_INTERVAL_SECONDS = 10;
const DEFAULT_GITHUB_REPO = "https://github.com/vvce24ise0197-cell/AutoBuild";

let countdownSeconds = REFRESH_INTERVAL_SECONDS;
let isFetching = false;
let toastTimer = null;
let lastConsoleText = "";

/* ---------- Utility Helpers ---------- */

function valueOrNA(val) {
    if (val === null || val === undefined) return "N/A";
    const str = String(val).trim();
    return str === "" ? "N/A" : str;
}

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function formatUptime(totalSeconds) {
    if (totalSeconds === null || totalSeconds === undefined || Number.isNaN(Number(totalSeconds))) {
        return "N/A";
    }
    const sec = Math.max(0, Math.floor(Number(totalSeconds)));
    const days = Math.floor(sec / 86400);
    const hrs = Math.floor((sec % 86400) / 3600);
    const mins = Math.floor((sec % 3600) / 60);
    const rem = sec % 60;

    if (days > 0) return `${days}d ${hrs}h ${mins}m`;
    if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
    if (mins > 0) return `${mins}m ${rem}s`;
    return `${rem}s`;
}

function formatLocalClock(date = new Date()) {
    return date.toLocaleTimeString([], { hour12: true, hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = valueOrNA(value);
}

function setBadge(id, text, styleClass) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = valueOrNA(text);
    el.className = `inline-badge ${styleClass}`;
}

function showToast(message, type = "info") {
    const toast = document.getElementById("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

/* ---------- UI State Updaters ---------- */

function setConnectionPill(state, label) {
    const pill = document.getElementById("live-status-pill");
    const text = document.getElementById("live-status-text");
    if (!pill || !text) return;
    pill.className = `status-pill ${state}`;
    text.textContent = label;
}

function setErrorBanner(show, title, message) {
    const banner = document.getElementById("error-banner");
    if (!banner) return;
    banner.hidden = !show;
    if (show) {
        setText("error-title", title);
        setText("error-message", message);
    }
}

function renderStages(stages) {
    const grid = document.getElementById("stages-grid");
    const badge = document.getElementById("stages-count-badge");
    if (!grid) return;

    if (!Array.isArray(stages) || stages.length === 0) {
        grid.innerHTML = `<div class="stage-empty">N/A — No pipeline stages reported by backend.</div>`;
        if (badge) badge.textContent = "0 Stages";
        return;
    }

    if (badge) badge.textContent = `${stages.length} Stage${stages.length === 1 ? "" : "s"}`;
    grid.innerHTML = stages.map((stage, index) => {
        const cleanTitle = String(stage).replace(/^Stage\s*\d+\s*:\s*/i, "").trim();
        return `
            <div class="stage-card">
                <div class="stage-index">${index + 1}</div>
                <div>
                    <div class="stage-name">${escapeHtml(cleanTitle || stage)}</div>
                    <div class="stage-meta">Jenkinsfile Stage ${index + 1}</div>
                </div>
            </div>
        `;
    }).join("");
}

function resetDashboardOffline(errorDetail) {
    setConnectionPill("status-stopped", "Stopped • Offline");
    setErrorBanner(
        true,
        "Backend Offline — Unable to Fetch Live Status",
        `Could not connect to ${STATUS_URL}. ${errorDetail}. Make sure your Java server is running on port 8082.`
    );

    const healthMeta = document.getElementById("meta-health");
    if (healthMeta) {
        healthMeta.textContent = "DOWN";
        healthMeta.classList.remove("loading-shimmer");
        healthMeta.style.color = "#fca5a5";
    }
    setText("meta-last-sync", formatLocalClock());
    setText("meta-port", "N/A");
    setText("meta-latency", "Timeout");

    // Reset 4 primary cards to N/A (no fake/stale live status)
    setText("card-app-status", "Stopped");
    setText("card-app-name", "Application: N/A");
    setBadge("card-health-badge", "DOWN", "badge-red");

    setText("card-build-status", "N/A");
    setText("card-build-number", "Build: N/A");
    setBadge("card-build-badge", "OFFLINE", "badge-red");

    setText("card-docker-deploy", "N/A");
    setText("card-container-short", "Container: N/A");
    setBadge("card-port-badge", "Port: N/A", "badge-neutral");

    setText("card-uptime", "N/A");
    setText("card-java-short", "Java: N/A");
    setBadge("card-uptime-seconds", "Offline", "badge-red");

    // Runtime details
    setText("det-image", "N/A");
    setText("det-container", "N/A");
    setText("det-java", "N/A");
    setText("det-port", "N/A");
    setText("det-os", "N/A");
    setText("det-server-time", "N/A");

    // Jenkins details
    setText("jk-job-name", "N/A");
    setText("jk-build-number", "N/A");
    setText("jk-build-status", "N/A");
    setText("jk-build-duration", "N/A");

    // GitHub dynamic fields (keep configured repo link accessible)
    setText("gh-branch", "N/A");
    setText("gh-commit", "N/A");

    // Console output
    const consoleEl = document.getElementById("console-output");
    const termLive = document.getElementById("terminal-live-label");
    if (termLive) {
        termLive.textContent = "OFFLINE";
        termLive.classList.add("offline");
    }
    if (consoleEl) {
        consoleEl.classList.add("is-error");
        lastConsoleText =
            `[${formatLocalClock()}] ERROR: Connection failed to ${STATUS_URL}\n` +
            `[${formatLocalClock()}] Detail: ${errorDetail}\n` +
            `[${formatLocalClock()}] Action: Verify AutoBuild backend is running on port 8082 and click Refresh.`;
        consoleEl.textContent = lastConsoleText;
    }

    renderStages([]);
}

function updateGitHubLink(repoUrl) {
    const cleanUrl = (repoUrl && /^https?:\/\//i.test(repoUrl)) ? repoUrl.trim() : DEFAULT_GITHUB_REPO;
    const repoLink = document.getElementById("gh-repo-link");
    const headerLink = document.getElementById("gh-header-link");
    const footerLink = document.getElementById("footer-gh-link");

    if (repoLink) {
        repoLink.href = cleanUrl;
        repoLink.textContent = cleanUrl;
    }
    if (headerLink) headerLink.href = cleanUrl;
    if (footerLink) footerLink.href = cleanUrl;
}

function applyLiveData(healthData, statusData, latencyMs) {
    const isUp = healthData && String(healthData.status || "").toUpperCase() === "UP";
    const appStatus = valueOrNA(statusData.status);

    setConnectionPill(isUp ? "status-running" : "status-stopped", isUp ? "Live • Running" : "Stopped");
    setErrorBanner(false, "", "");

    // Hero welcome banner & metadata
    setText("welcome-title", statusData.welcome || "Welcome to AutoBuild DevOps Project!");
    const healthMeta = document.getElementById("meta-health");
    if (healthMeta) {
        healthMeta.textContent = healthData && healthData.status ? `${healthData.status}` : "N/A";
        healthMeta.classList.remove("loading-shimmer");
        healthMeta.style.color = isUp ? "#86efac" : "#fca5a5";
    }
    setText("meta-last-sync", formatLocalClock());
    setText("meta-port", statusData.port !== undefined ? String(statusData.port) : "N/A");
    setText("meta-latency", `${latencyMs} ms`);

    // Card 1: Application Status
    setText("card-app-status", appStatus);
    setText("card-app-name", `Application: ${valueOrNA(statusData.application)}`);
    setBadge("card-health-badge", healthData ? healthData.status : "N/A", isUp ? "badge-green" : "badge-red");

    // Card 2: Build Status (uses API values if provided, else N/A)
    const buildStatusVal = valueOrNA(statusData.buildStatus || statusData.jenkinsBuildStatus);
    const buildNumVal = valueOrNA(statusData.buildNumber);
    setText("card-build-status", buildStatusVal);
    setText("card-build-number", `Build: ${buildNumVal}`);
    const buildBadgeClass = buildStatusVal === "N/A"
        ? "badge-neutral"
        : (/fail|error/i.test(buildStatusVal) ? "badge-red" : (/success|pass/i.test(buildStatusVal) ? "badge-green" : "badge-orange"));
    setBadge("card-build-badge", buildStatusVal === "N/A" ? "No CI Data" : buildStatusVal, buildBadgeClass);

    // Card 3: Docker Deployment
    setText("card-docker-deploy", statusData.deployment);
    setText("card-container-short", `Container: ${valueOrNA(statusData.containerName)}`);
    setBadge("card-port-badge", statusData.port !== undefined ? `Port: ${statusData.port}` : "Port: N/A", "badge-cyan");

    // Card 4: Application Uptime
    setText("card-uptime", formatUptime(statusData.uptimeSeconds));
    setText("card-java-short", `Java: ${valueOrNA(statusData.javaVersion)}`);
    setBadge("card-uptime-seconds", statusData.uptimeSeconds !== undefined ? `${statusData.uptimeSeconds}s` : "N/A", "badge-green");

    // Runtime & Deployment Details
    setText("det-image", statusData.imageName);
    setText("det-container", statusData.containerName);
    setText("det-java", statusData.javaVersion);
    setText("det-port", statusData.port);
    setText("det-os", statusData.osName);
    setText("det-server-time", statusData.serverTime);

    // Jenkins Build Details (dynamic from API or N/A)
    setText("jk-job-name", statusData.jenkinsJobName || statusData.jobName);
    setText("jk-build-number", statusData.buildNumber);
    setText("jk-build-status", statusData.buildStatus || statusData.jenkinsBuildStatus);
    setText("jk-build-duration", statusData.buildDuration);

    // GitHub Repository Integration
    updateGitHubLink(statusData.githubRepo || statusData.repositoryUrl || statusData.repoUrl);
    setText("gh-branch", statusData.branch || statusData.gitBranch);
    setText("gh-commit", statusData.latestCommit || statusData.commitHash || statusData.commit);

    // Terminal console output
    const termTitle = document.getElementById("terminal-title");
    const termLive = document.getElementById("terminal-live-label");
    const consoleEl = document.getElementById("console-output");
    if (termTitle) {
        termTitle.textContent = `${valueOrNA(statusData.application).toLowerCase()}@${valueOrNA(statusData.containerName)} — java Main`;
    }
    if (termLive) {
        termLive.textContent = isUp ? "LIVE" : "STOPPED";
        termLive.classList.toggle("offline", !isUp);
    }
    if (consoleEl) {
        consoleEl.classList.remove("is-error");
        lastConsoleText =
            `$ java -cp out Main\n` +
            `${valueOrNA(statusData.welcome)}\n\n` +
            `Application: ${valueOrNA(statusData.application)}\n` +
            `Status: ${appStatus}\n` +
            `Deployment: ${valueOrNA(statusData.deployment)}\n\n` +
            `[INFO] Image: ${valueOrNA(statusData.imageName)} | Container: ${valueOrNA(statusData.containerName)}\n` +
            `[INFO] Health: ${valueOrNA(healthData ? healthData.status : null)} | Uptime: ${formatUptime(statusData.uptimeSeconds)} | Synced: ${valueOrNA(statusData.serverTime)}`;
        consoleEl.textContent = lastConsoleText;
    }

    // Pipeline stages
    renderStages(statusData.stages);
}

/* ---------- Data Fetching ---------- */

async function fetchDashboardData(isManual = false) {
    if (isFetching) return;
    isFetching = true;

    const refreshBtn = document.getElementById("refresh-btn");
    if (refreshBtn) {
        refreshBtn.classList.add("loading");
        refreshBtn.disabled = true;
    }

    const startedAt = performance.now();
    try {
        const [healthRes, statusRes] = await Promise.all([
            fetch(HEALTH_URL, { cache: "no-store" }),
            fetch(STATUS_URL, { cache: "no-store" })
        ]);

        if (!healthRes.ok) throw new Error(`/api/health returned HTTP ${healthRes.status}`);
        if (!statusRes.ok) throw new Error(`/api/status returned HTTP ${statusRes.status}`);

        const [healthData, statusData] = await Promise.all([
            healthRes.json(),
            statusRes.json()
        ]);

        const latencyMs = Math.round(performance.now() - startedAt);
        applyLiveData(healthData, statusData, latencyMs);

        if (isManual) {
            showToast(`Status refreshed (${latencyMs} ms)`, "success");
        }
    } catch (err) {
        resetDashboardOffline(err.message || "Network error");
        if (isManual) {
            showToast("Failed to reach backend API", "error");
        }
    } finally {
        isFetching = false;
        countdownSeconds = REFRESH_INTERVAL_SECONDS;
        setText("meta-countdown", `${countdownSeconds}s`);
        if (refreshBtn) {
            refreshBtn.classList.remove("loading");
            refreshBtn.disabled = false;
        }
    }
}

/* ---------- Auto-Refresh Countdown ---------- */

function startAutoRefresh() {
    setInterval(() => {
        if (isFetching) return;
        countdownSeconds -= 1;
        if (countdownSeconds <= 0) {
            fetchDashboardData(false);
        } else {
            setText("meta-countdown", `${countdownSeconds}s`);
        }
    }, 1000);
}

/* ---------- Interactions ---------- */

function initInteractions() {
    const refreshBtn = document.getElementById("refresh-btn");
    if (refreshBtn) {
        refreshBtn.addEventListener("click", () => fetchDashboardData(true));
    }

    const retryBtn = document.getElementById("error-retry-btn");
    if (retryBtn) {
        retryBtn.addEventListener("click", () => fetchDashboardData(true));
    }

    const copyBtn = document.getElementById("copy-console-btn");
    if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(lastConsoleText || "");
                showToast("Console output copied!", "success");
            } catch (e) {
                showToast("Copy blocked by browser permissions", "error");
            }
        });
    }

    // Mobile navbar toggle
    const navToggle = document.getElementById("nav-toggle");
    const navLinks = document.getElementById("nav-links");
    if (navToggle && navLinks) {
        navToggle.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("open");
            navToggle.setAttribute("aria-expanded", String(isOpen));
        });
        navLinks.querySelectorAll("a").forEach(link => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("open");
                navToggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    // Highlight active section link on click
    document.querySelectorAll(".nav-link").forEach(link => {
        link.addEventListener("click", () => {
            document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
            link.classList.add("active");
        });
    });
}

document.addEventListener("DOMContentLoaded", () => {
    updateGitHubLink(DEFAULT_GITHUB_REPO);
    initInteractions();
    fetchDashboardData(false);
    startAutoRefresh();
});
