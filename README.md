# AutoBuild – Automated Java Application Build and Deployment Using Jenkins, GitHub and Docker

## 1. Abstract

**AutoBuild** is a beginner-friendly DevOps project that demonstrates a complete, automated **Continuous Integration and Continuous Deployment (CI/CD)** pipeline for a Java application. Whenever code is pushed to **GitHub**, **Jenkins** automatically checks out the repository, compiles and tests the Java program, builds a Docker image named `autobuild-app`, replaces any previous container, launches a fresh container named `autobuild-container`, and verifies the deployment output. The project eliminates manual build and deployment steps using only four core tools: **Java, Jenkins, GitHub, and Docker**.

---

## 2. Introduction

In modern software engineering, developers push code updates frequently. Building, testing, and deploying every change by hand is slow and error-prone. **AutoBuild** solves this by connecting GitHub, Jenkins, and Docker into a single automated pipeline that uses the **Jenkins Dashboard** as its visual control center.

---

## 3. Problem Statement

Manual compilation, testing, and deployment of Java applications across developer machines lead to:
- Inconsistent runtime environments ("works on my machine" issues).
- Slow, repetitive manual steps whenever code changes.
- Risk of deploying untested or broken code.
- Difficulty tracking build numbers, logs, and deployment failures.

---

## 4. Objectives

1. Develop a simple, clean Java application with clear deployment status output.
2. Host and version-control the project on **GitHub**.
3. Automate checkout, compilation, testing, image building, container deployment, and verification in **Jenkins** using an 8-stage Declarative `Jenkinsfile`.
4. Package and execute the compiled Java program inside a **Docker** container (`autobuild-container`) built from `autobuild-app`.
5. Support both automatic **GitHub webhook** triggers and manual **Build Now** execution.
6. Provide reliable error detection so the pipeline stops immediately if any critical stage fails.

---

## 5. Existing System

In a traditional (manual) workflow:
1. A developer edits `Main.java` locally.
2. Someone manually copies the files to another machine.
3. They manually run `javac Main.java` and `java Main`.
4. Environment mismatches (different JDK versions) cause unexpected errors.
5. There is no centralized build history, automated test gate, or container rollback.

---

## 6. Proposed System

In **AutoBuild**:
1. Source code is stored in a **GitHub** repository.
2. A **GitHub webhook** (or manual **Build Now** click) triggers **Jenkins**.
3. Jenkins executes 8 clearly named stages from checkout to deployment verification.
4. Automated output testing verifies the compiled program before Docker packaging.
5. A multi-stage **Dockerfile** produces a clean `autobuild-app` image on `eclipse-temurin:21-jre`.
6. Any old `autobuild-container` is removed and a new container is launched and verified automatically.

---

## 7. Technologies Used

| Technology | Role in AutoBuild |
| --- | --- |
| **Java (JDK 21 / 17+)** | Core application (`src/Main.java`) compiled with `javac` |
| **Jenkins** | Declarative CI/CD pipeline server and main dashboard UI |
| **GitHub** | Source code hosting, version control, and webhook trigger source |
| **Docker** | Containerization (`autobuild-app` image and `autobuild-container` runtime) |

*No Python, Node.js, React, Angular, AWS, Kubernetes, or unnecessary frontend is used.*

---

## 8. System Architecture

```mermaid
flowchart LR
    DEV["Developer"] -->|git push| GH["GitHub Repository"]
    GH -->|Webhook / Poll| J1["Stage 1: Pipeline Initialization"]
    J1 --> J2["Stage 2: GitHub Source Code Checkout"]
    J2 --> J3["Stage 3: Java Application Compilation"]
    J3 --> J4["Stage 4: Application Testing"]
    J4 --> J5["Stage 5: Docker Image Creation<br/>(autobuild-app)"]
    J5 --> J6["Stage 6: Docker Container Execution<br/>(autobuild-container)"]
    J6 --> J7["Stage 7: Deployment Verification"]
    J7 --> J8["Stage 8: Pipeline Completion"]
```

### Text Diagram (for Lab Records)

```text
  GitHub  -->  Jenkins Pipeline (8 Stages)  -->  Java Build  -->  Testing
     -->  Docker Image (autobuild-app)  -->  Docker Container (autobuild-container)
     -->  Deployment Verification  -->  Successful Deployment
```

---

## 9. Project Folder Structure

```text
AutoBuild/
├── src/
│   └── Main.java        # Java application printing AutoBuild status banner
├── Dockerfile           # Multi-stage Docker build (JDK builder -> JRE runtime)
├── Jenkinsfile          # 8-stage Declarative Jenkins Pipeline
├── README.md            # Documentation, setup guides, troubleshooting & viva Q&A
└── .gitignore           # Excludes compiled bytecode (out/, *.class) & temp files
```

---

## 10. Module Description

1. **Java Application Module (`src/Main.java`)**  
   Prints the exact status banner:
   ```text
   Welcome to AutoBuild DevOps Project!

   Application: AutoBuild
   Status: Successfully Running
   Deployment: Docker Container
   ```
   When run locally, it prints and exits with code `0`. When run inside Docker (`ENV AUTOBUILD_KEEP_ALIVE=true`), it flushes the output immediately and stays alive so `docker ps` shows `autobuild-container` as `Up`, shutting down gracefully on `docker stop`.

2. **Docker Module (`Dockerfile`)**  
   - **Stage 1 (`builder`):** Uses `eclipse-temurin:21-jdk` to compile `src/Main.java` into `/build/out/Main.class`.
   - **Stage 2 (runtime):** Uses lightweight `eclipse-temurin:21-jre`, copies only `Main.class`, sets `AUTOBUILD_KEEP_ALIVE=true`, and runs `CMD ["java", "Main"]`.

3. **Jenkins CI/CD Module (`Jenkinsfile`)**  
   Implements all 8 required stages, works on both Windows (`bat`) and Linux (`sh`), supports `githubPush()` webhooks and manual **Build Now**, cleans up any previous `autobuild-container`, and stops on any real error.

4. **GitHub SCM Module**  
   Tracks `src/Main.java`, `Dockerfile`, `Jenkinsfile`, `README.md`, and `.gitignore` (excluding `out/` and `*.class` via `.gitignore`).

---

## 11. Implementation – Jenkins Pipeline Stages

| Stage | Name | What It Does |
| --- | --- | --- |
| 1 | `Stage 1: Pipeline Initialization` | Prints build info and verifies `java`, `javac`, and `docker` versions |
| 2 | `Stage 2: GitHub Source Code Checkout` | Pulls the latest source code from GitHub via `checkout scm` |
| 3 | `Stage 3: Java Application Compilation` | Compiles `src/Main.java` into `out/Main.class` |
| 4 | `Stage 4: Application Testing` | Runs `Main` (`AUTOBUILD_KEEP_ALIVE=false`) and asserts all 4 required lines appear in stdout |
| 5 | `Stage 5: Docker Image Creation` | Checks Docker daemon (`docker info`) and builds `autobuild-app:<BUILD_NUMBER>` and `autobuild-app:latest` |
| 6 | `Stage 6: Docker Container Execution` | Removes old `autobuild-container` (if present) and runs a new detached container |
| 7 | `Stage 7: Deployment Verification` | Verifies `State.Running` is `true` and checks `docker logs autobuild-container` for all 4 expected lines |
| 8 | `Stage 8: Pipeline Completion` | Prints final summary with build number, image, container name, and status |

---

## 12. Windows Installation & Execution Guide

### Step 1: Install Java JDK
1. Download **Eclipse Temurin JDK 21 (Windows x64 `.msi`)** from https://adoptium.net/.
2. During installation, enable **Add to PATH** and **Set JAVA_HOME variable**.
3. Open **Command Prompt** or **PowerShell** and verify:
   ```cmd
   java -version
   javac -version
   ```

### Step 2: Install Docker Desktop
1. Download **Docker Desktop for Windows** from https://www.docker.com/products/docker-desktop/.
2. Install with **WSL 2** enabled and restart if prompted.
3. Launch Docker Desktop and wait until it shows **Engine running**.
4. Verify:
   ```cmd
   docker --version
   docker info
   ```

### Step 3: Install Jenkins
1. Download the **Jenkins LTS Windows installer (`.msi`)** from https://www.jenkins.io/download/.
2. Run the installer:
   - Choose port **`8081`** (avoids conflicts with other services on `8080`).
   - Select your installed JDK 21 folder.
   - Run as **LocalSystem** or your Windows user account (for simple local access to Docker Desktop).
3. Open **http://localhost:8081** in your browser.
4. Unlock Jenkins using the password from `C:\ProgramData\Jenkins\.jenkins\secrets\initialAdminPassword`.
5. Click **Install suggested plugins** and create your Jenkins admin account.

### Step 4: Configure Jenkins with Java Environment
1. Go to **Manage Jenkins → Tools**.
2. Under **JDK installations**, click **Add JDK**:
   - Name: `JDK21`
   - Uncheck *Install automatically*
   - `JAVA_HOME`: your JDK path (e.g., `C:\Program Files\Eclipse Adoptium\jdk-21.x.x.x-hotspot`)
3. Click **Save**.

### Step 5: Configure Docker Access for Jenkins
1. Ensure **Docker Desktop** is running under your Windows account.
2. Open **Services (`services.msc`)** → find **Jenkins** → check **Log On** tab.
   - If Jenkins runs as `LocalSystem` and reports `docker: error during connect`, either run Jenkins under your Windows user account (same account running Docker Desktop) **or** run Jenkins manually in your terminal via `java -jar jenkins.war --httpPort=8081`.
3. Verify inside a Jenkins test build or Freestyle job that `docker info` succeeds.

### Step 6: Create a GitHub Repository
1. Sign in to https://github.com.
2. Click **New repository**.
3. Name it **`AutoBuild`** (Public or Private) and click **Create repository**.
4. Note your repository URL placeholder:
   `https://github.com/<YOUR_USERNAME>/AutoBuild.git`

### Step 7: Upload and Push the AutoBuild Project
From inside the `AutoBuild` folder:
```cmd
git init
git add .
git commit -m "Initial commit: AutoBuild Java Jenkins Docker CI/CD project"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/AutoBuild.git
git push -u origin main
```
*(Replace `<YOUR_USERNAME>` with your actual GitHub username.)*

### Step 8: Create a Jenkins Pipeline Job
1. On the Jenkins dashboard, click **New Item**.
2. Enter name: **`AutoBuild-Pipeline`**.
3. Choose **Pipeline** and click **OK**.

### Step 9: Connect the GitHub Repository
1. Under **General**, check **GitHub project** and enter:
   `https://github.com/<YOUR_USERNAME>/AutoBuild/`
2. Under **Build Triggers**, check **GitHub hook trigger for GITScm polling**.
3. Under **Pipeline**:
   - **Definition**: `Pipeline script from SCM`
   - **SCM**: `Git`
   - **Repository URL**: `https://github.com/<YOUR_USERNAME>/AutoBuild.git`
   - If the repository is **private**, add a **Username with password** credential using your GitHub username and a **Personal Access Token (PAT)** (do NOT store passwords in code or `Jenkinsfile`).
   - **Branch Specifier**: `*/main`
   - **Script Path**: `Jenkinsfile`
4. Click **Save**.

### Step 10: Configure the GitHub Webhook
> GitHub cannot send webhooks directly to `http://localhost:8081`. If Jenkins runs on your local PC, expose port `8081` temporarily using a secure HTTPS tunnel tool (or deploy Jenkins on a public server) to obtain a public URL like `https://<YOUR_PUBLIC_HOST>`.

1. Open your GitHub repository → **Settings → Webhooks → Add webhook**.
2. **Payload URL**: `https://<YOUR_PUBLIC_HOST>/github-webhook/` *(keep the trailing slash `/`!)*
3. **Content type**: `application/json`
4. **Which events would you like to trigger this webhook?**: `Just the push event`
5. Ensure **Active** is checked and click **Add webhook**.
6. Wait a few seconds — a green checkmark confirms GitHub delivered the ping to Jenkins.

### Step 11: Execute the Pipeline
- **Automatic:** Edit `src/Main.java`, commit, and run `git push`. Jenkins starts a new build automatically via the webhook.
- **Manual:** Open **`AutoBuild-Pipeline`** in Jenkins and click **Build Now**.

### Step 12: Verify Docker Container & Application Output
In **Command Prompt** or **PowerShell**:
```cmd
docker images autobuild-app
docker ps --filter name=autobuild-container
docker logs autobuild-container
```
Expected log output:
```text
Welcome to AutoBuild DevOps Project!

Application: AutoBuild
Status: Successfully Running
Deployment: Docker Container
```

### How to Run Locally (Without Jenkins)
```cmd
mkdir out
javac -encoding UTF-8 -d out src\Main.java
java -cp out Main
```

### How to Run with Docker (Without Jenkins)
```cmd
docker build -t autobuild-app:latest .
docker rm -f autobuild-container
docker run -d --name autobuild-container autobuild-app:latest
docker ps --filter name=autobuild-container
docker logs autobuild-container
```

---

## 13. Demonstrating the Project Using the Jenkins Dashboard

During a lab evaluation or viva, open **Jenkins → `AutoBuild-Pipeline`** and show:
1. **Build History & Build Number** (e.g., `#1`, `#2`, `#3` on the left sidebar).
2. **Pipeline Execution Status** (green circle = success, red circle = failure).
3. **Stage View** showing all 8 stages side by side with individual durations and pass/fail indicators.
4. **Console Output** of the latest build showing:
   - `Stage 4: Application Testing` captured output and `PASSED` message.
   - `Stage 5: Docker Image Creation` (`docker images autobuild-app`).
   - `Stage 6: Docker Container Execution` (`docker ps` showing `autobuild-container` as `Up`).
   - `Stage 7: Deployment Verification` printing `Container running state: true` and the container logs.
5. **Command Prompt verification** running `docker ps` and `docker logs autobuild-container`.

---

## 14. Error Handling & Troubleshooting

| Error | Likely Cause | Fix |
| --- | --- | --- |
| `Jenkins cannot access Docker` / `permission denied` | Jenkins service user lacks Docker Desktop access | Run Jenkins under your Windows user account (in `services.msc`) or launch `jenkins.war` in your logged-in terminal |
| `java` or `javac` not found | JDK not installed or not on system `PATH` | Install Temurin JDK 21, add `<JDK>\bin` to system `PATH`, restart Jenkins, and configure `JAVA_HOME` under **Manage Jenkins → Tools** |
| `Docker daemon not running` / `error during connect` | Docker Desktop is closed or still starting | Start Docker Desktop, wait until **Engine running**, verify `docker info` succeeds |
| `GitHub authentication failure` (`403` / `invalid credentials`) | Private repo accessed with old password or expired token | Create a GitHub **Personal Access Token (PAT)** with `repo` scope and store it in **Jenkins Credentials** |
| `Docker image build failure` | Syntax error in `src/Main.java`, missing internet to pull base image, or typo in `Dockerfile` | Fix the reported compiler error in `src/Main.java` and ensure Docker has internet access to pull `eclipse-temurin:21-jdk` and `21-jre` |
| `Container name conflict` (`already in use by container`) | Old `autobuild-container` wasn't removed | Run `docker rm -f autobuild-container` (Stage 6 does this automatically) |
| `Jenkins pipeline failure` | Any stage returned a non-zero exit code | Click the red build number → **Console Output**, read the first red/error stage, fix the root cause, push to GitHub, and re-run |

---

## 15. Advantages

- Eliminates manual compiling, testing, and deployment.
- Guarantees identical runtime behavior through Docker containerization.
- Stops bad code early via Stage 4 automated output testing.
- Cleans up old containers automatically before redeploying.
- Easy to understand, modify, and demonstrate on a laptop.

---

## 16. Results

- **Java Compilation & Local Execution:** Verified with JDK (`javac` and `java`) — prints the exact 5-line AutoBuild banner and exits cleanly with code `0`.
- **Docker Build & Container Execution:** Multi-stage `Dockerfile` packages `Main.class` into `autobuild-app` and runs `autobuild-container` so both `docker ps` and `docker logs` confirm deployment. *(Check our live test report for whether the Docker daemon was reachable in your current environment.)*
- **Jenkins CI/CD Pipeline:** Complete 8-stage Declarative `Jenkinsfile` configured for GitHub webhooks and manual **Build Now**.

---

## 17. Conclusion

**AutoBuild** successfully demonstrates how **GitHub**, **Jenkins**, and **Docker** work together to automate the lifecycle of a Java application — from source commit to verified containerized deployment — giving beginners practical hands-on experience with real DevOps workflows.

---

## 18. Future Scope

- Push built `autobuild-app` images to Docker Hub.
- Add email/chat notifications in the `post` block for build failures.
- Expand Java tests using JUnit as the application grows.
- Add code quality scanning stages before image creation.

---

## 19. References

1. Java Documentation (Oracle / OpenJDK): https://docs.oracle.com/en/java/
2. Eclipse Temurin OpenJDK: https://adoptium.net/
3. Jenkins Declarative Pipeline Documentation: https://www.jenkins.io/doc/book/pipeline/
4. Docker Official Documentation: https://docs.docker.com/
5. GitHub Webhooks Documentation: https://docs.github.com/en/webhooks

---

## 20. College Viva Preparation

### Simple-English Explanations

- **Project Explanation:** "AutoBuild is a DevOps automation project. Whenever I push Java code to GitHub, Jenkins automatically downloads it, compiles it, tests the output, builds a Docker image named `autobuild-app`, stops the old container, runs a new container named `autobuild-container`, and verifies that the output is correct."
- **CI/CD:** Continuous Integration (CI) automatically builds and tests code on every change; Continuous Deployment (CD) automatically delivers that verified code into a running container.
- **GitHub:** A cloud platform that stores Git source code, tracks every change, and sends webhook notifications to Jenkins when new code is pushed.
- **Jenkins:** An open-source automation server that reads our `Jenkinsfile` and runs all pipeline stages automatically, showing green/red status on its dashboard.
- **Docker:** A containerization tool that packages our compiled Java program together with the Java runtime so it runs the exact same way on any machine.

### Stage-by-Stage Pipeline Summary
1. **Pipeline Initialization:** Prints build details and verifies Java and Docker are installed.
2. **GitHub Source Code Checkout:** Downloads the latest code from GitHub.
3. **Java Application Compilation:** Compiles `src/Main.java` into `out/Main.class` using `javac`.
4. **Application Testing:** Runs the compiled program and verifies all 4 required output lines appear.
5. **Docker Image Creation:** Builds the `autobuild-app` image using the `Dockerfile`.
6. **Docker Container Execution:** Removes any old `autobuild-container` and starts a new one.
7. **Deployment Verification:** Confirms the container is running (`State.Running == true`) and its logs contain the expected output.
8. **Pipeline Completion:** Prints the final build summary.

### 20 Short Viva Questions and Answers

1. **What is AutoBuild?**  
   An automated Java build and deployment project using GitHub, Jenkins, and Docker.
2. **What is DevOps?**  
   A set of practices and tools that combine software development (Dev) and IT operations (Ops) to automate building, testing, and deploying software.
3. **What is CI/CD?**  
   Continuous Integration (auto-build and auto-test) and Continuous Deployment/Delivery (auto-deploying verified builds).
4. **Why do we use GitHub in this project?**  
   To store source code, track commit history, and trigger Jenkins automatically via a webhook on every push.
5. **What is a GitHub webhook?**  
   An HTTP notification sent automatically by GitHub to Jenkins (`/github-webhook/`) whenever code is pushed.
6. **What is a `Jenkinsfile`?**  
   A text file stored inside the repository that defines the entire Jenkins pipeline as code.
7. **What is a Declarative Pipeline in Jenkins?**  
   A structured, easy-to-read pipeline syntax starting with `pipeline { agent any stages { ... } }`.
8. **How many stages does the AutoBuild pipeline have?**  
   Eight stages, from Pipeline Initialization to Pipeline Completion.
9. **What happens if Stage 4 (Application Testing) fails?**  
   Jenkins stops the pipeline immediately, marks the build as failed, and skips Docker image creation and deployment.
10. **What is the difference between a manual trigger and a webhook trigger?**  
    Manual requires clicking **Build Now**; a webhook triggers Jenkins automatically after `git push`.
11. **What is a `Dockerfile`?**  
    A blueprint of instructions that tells Docker how to build a container image.
12. **Why does our `Dockerfile` use two stages (multi-stage build)?**  
    Stage 1 (`jdk`) compiles `Main.java`; Stage 2 (`jre`) copies only `Main.class` to keep the final image smaller and cleaner.
13. **What is the difference between a Docker image and a Docker container?**  
    An image (`autobuild-app`) is a read-only template; a container (`autobuild-container`) is a live running instance of that image.
14. **Why do we remove the old `autobuild-container` in Stage 6?**  
    Docker does not allow two containers with the same name, and removing the old one ensures the newest build is running.
15. **What command checks if a container is currently running?**  
    `docker ps` (or `docker inspect -f "{{.State.Running}}" autobuild-container`).
16. **How do we view the Java application output inside Docker?**  
    `docker logs autobuild-container`.
17. **What does `AUTOBUILD_KEEP_ALIVE=true` do in `Main.java`?**  
    It keeps the JVM alive inside Docker so `docker ps` shows the container as `Up` after printing the banner, while exiting cleanly on `docker stop`.
18. **Why is `.gitignore` needed?**  
    It stops Git from uploading generated files like `out/` and `*.class` to GitHub.
19. **What is the purpose of the `post` block in `Jenkinsfile`?**  
    It runs final actions and prints clear `success`, `failure`, and `always` messages after the stages finish.
20. **Where can you see the build number and stage status?**  
    On the **Jenkins Dashboard** inside the `AutoBuild-Pipeline` job page (Build History and Stage View).
