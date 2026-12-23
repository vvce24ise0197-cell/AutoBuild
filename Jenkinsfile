// =============================================================================
// Declarative Jenkins Pipeline for AutoBuild
// Workflow:
//   GitHub -> Jenkins -> Java Build -> Testing -> Docker Image ->
//   Docker Container -> Deployment Verification -> Completion
//
// Image Name     : autobuild-app
// Container Name : autobuild-container
// Supports both Windows Jenkins (bat) and Linux/Docker Jenkins (sh).
// =============================================================================

pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    triggers {
        // Enables automatic builds when a GitHub webhook notifies Jenkins.
        // Manual "Build Now" remains available in the Jenkins dashboard.
        githubPush()
    }

    environment {
        IMAGE_NAME     = 'autobuild-app'
        CONTAINER_NAME = 'autobuild-container'
        IMAGE_TAG      = "${env.BUILD_NUMBER ?: 'latest'}"
        APP_PORT       = '8082'
        // Replace with your real GitHub repository URL if configuring inline:
        // GIT_REPO_URL = 'https://github.com/YOUR_USERNAME/AutoBuild.git'
    }

    stages {

        stage('Stage 1: Pipeline Initialization') {
            steps {
                echo '===================================================='
                echo '  AutoBuild CI/CD Pipeline Initialized'
                echo "  Job Name       : ${env.JOB_NAME}"
                echo "  Build Number   : ${env.BUILD_NUMBER}"
                echo "  Image Name     : ${IMAGE_NAME}:${IMAGE_TAG}"
                echo "  Container Name : ${CONTAINER_NAME}"
                echo '===================================================='
                script {
                    if (isUnix()) {
                        sh 'java -version && javac -version && docker --version'
                    } else {
                        bat 'java -version && javac -version && docker --version'
                    }
                }
            }
        }

        stage('Stage 2: GitHub Source Code Checkout') {
            steps {
                echo 'Fetching latest AutoBuild source code from GitHub...'
                // Uses the Git repository configured in Jenkins job -> Pipeline from SCM.
                checkout scm
                script {
                    if (isUnix()) {
                        sh 'ls -la && ls -la src'
                    } else {
                        bat 'dir && dir src'
                    }
                }
            }
        }

        stage('Stage 3: Java Application Compilation') {
            steps {
                echo 'Compiling src/Main.java into out/...'
                script {
                    if (isUnix()) {
                        sh '''
                            set -e
                            rm -rf out
                            mkdir -p out
                            javac -encoding UTF-8 -d out src/Main.java
                            ls -la out
                        '''
                    } else {
                        bat '''
                            if exist out rmdir /s /q out
                            mkdir out
                            javac -encoding UTF-8 -d out src\\Main.java || exit /b 1
                            dir out
                        '''
                    }
                }
            }
        }

        stage('Stage 4: Application Testing') {
            steps {
                echo 'Executing Java application and verifying expected output...'
                script {
                    def output = ''
                    if (isUnix()) {
                        output = sh(script: 'AUTOBUILD_TEST_MODE=true java -cp out Main', returnStdout: true).trim()
                    } else {
                        output = bat(script: '@echo off\r\nset AUTOBUILD_TEST_MODE=true\r\njava -cp out Main', returnStdout: true).trim()
                    }
                    echo "Captured application output:\n${output}"

                    def requiredLines = [
                        'Welcome to AutoBuild DevOps Project!',
                        'Application: AutoBuild',
                        'Status: Successfully Running',
                        'Deployment: Docker Container'
                    ]
                    for (String expected : requiredLines) {
                        if (!output.contains(expected)) {
                            error("Application test FAILED! Missing expected line: '${expected}'")
                        }
                    }
                    echo 'Application testing PASSED: all expected output lines verified.'
                }
            }
        }

        stage('Stage 5: Docker Image Creation') {
            steps {
                echo "Building Docker image: ${IMAGE_NAME}:${IMAGE_TAG} and ${IMAGE_NAME}:latest..."
                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            docker info > /dev/null
                            docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest .
                            docker images ${IMAGE_NAME}
                        """
                    } else {
                        bat """
                            docker info >nul || exit /b 1
                            docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest . || exit /b 1
                            docker images ${IMAGE_NAME}
                        """
                    }
                }
            }
        }

        stage('Stage 6: Docker Container Execution') {
            steps {
                echo "Cleaning up previous container (if any) and starting ${CONTAINER_NAME} on port ${APP_PORT}..."
                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            if docker ps -a --format '{{.Names}}' | grep -qx '${CONTAINER_NAME}'; then
                                echo "Removing existing container: ${CONTAINER_NAME}"
                                docker rm -f ${CONTAINER_NAME}
                            fi
                            docker run -d --name ${CONTAINER_NAME} -p ${APP_PORT}:8082 -e BUILD_NUMBER=${IMAGE_TAG} ${IMAGE_NAME}:${IMAGE_TAG}
                            docker ps --filter name=^${CONTAINER_NAME}\$
                        """
                    } else {
                        bat """
                            docker rm -f ${CONTAINER_NAME} >nul 2>&1 || ver >nul
                            docker run -d --name ${CONTAINER_NAME} -p ${APP_PORT}:8082 -e BUILD_NUMBER=${IMAGE_TAG} ${IMAGE_NAME}:${IMAGE_TAG} || exit /b 1
                            docker ps --filter name=${CONTAINER_NAME} || exit /b 1
                        """
                    }
                }
            }
        }

        stage('Stage 7: Deployment Verification') {
            steps {
                echo "Verifying ${CONTAINER_NAME} is running, logs match, and frontend responds..."
                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            sleep 2
                            STATE=\$(docker inspect -f '{{.State.Running}}' ${CONTAINER_NAME})
                            echo "Container running state: \$STATE"
                            if [ "\$STATE" != "true" ]; then
                                echo "Container logs:"
                                docker logs ${CONTAINER_NAME} || true
                                exit 1
                            fi
                            LOGS=\$(docker logs ${CONTAINER_NAME})
                            echo "=== Container Output ==="
                            echo "\$LOGS"
                            echo "========================"
                            echo "\$LOGS" | grep -q 'Welcome to AutoBuild DevOps Project!'
                            echo "\$LOGS" | grep -q 'Application: AutoBuild'
                            echo "\$LOGS" | grep -q 'Status: Successfully Running'
                            echo "\$LOGS" | grep -q 'Deployment: Docker Container'
                            curl -sf http://localhost:${APP_PORT}/api/health
                            echo ""
                        """
                    } else {
                        bat """
                            timeout /t 2 /nobreak >nul
                            for /f %%i in ('docker inspect -f "{{.State.Running}}" ${CONTAINER_NAME}') do set STATE=%%i
                            echo Container running state: %STATE%
                            if /i not "%STATE%"=="true" (
                                echo ERROR: Container is not running!
                                docker logs ${CONTAINER_NAME}
                                exit /b 1
                            )
                            echo === Container Output ===
                            docker logs ${CONTAINER_NAME}
                            echo ========================
                            docker logs ${CONTAINER_NAME} | findstr /C:"Welcome to AutoBuild DevOps Project!" >nul || exit /b 1
                            docker logs ${CONTAINER_NAME} | findstr /C:"Application: AutoBuild" >nul || exit /b 1
                            docker logs ${CONTAINER_NAME} | findstr /C:"Status: Successfully Running" >nul || exit /b 1
                            docker logs ${CONTAINER_NAME} | findstr /C:"Deployment: Docker Container" >nul || exit /b 1
                            curl -sf http://localhost:${APP_PORT}/api/health || exit /b 1
                            echo.
                        """
                    }
                }
            }
        }

        stage('Stage 8: Pipeline Completion') {
            steps {
                echo '===================================================='
                echo '  AutoBuild Pipeline Completed Successfully!'
                echo "  Build Number   : ${env.BUILD_NUMBER}"
                echo "  Docker Image   : ${IMAGE_NAME}:${IMAGE_TAG}"
                echo "  Container Name : ${CONTAINER_NAME}"
                echo '  Status         : Successfully Running'
                echo '===================================================='
            }
        }
    }

    post {
        success {
            echo "BUILD #${env.BUILD_NUMBER} SUCCESS: AutoBuild is built, tested, and running in Docker container '${CONTAINER_NAME}'."
        }
        failure {
            echo "BUILD #${env.BUILD_NUMBER} FAILED: Review the failing stage console output above to fix the issue."
        }
        always {
            echo 'AutoBuild pipeline execution finished.'
        }
    }
}
