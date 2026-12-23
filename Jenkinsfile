
pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    triggers {
        githubPush()
    }

    environment {
        IMAGE_NAME     = 'autobuild-app'
        CONTAINER_NAME = 'autobuild-container'
        IMAGE_TAG      = "${env.BUILD_NUMBER}"
        APP_PORT       = '8083'
        CONTAINER_PORT = '8082'
    }

    stages {

        stage('Stage 1: Pipeline Initialization') {
            steps {
                echo 'AutoBuild CI/CD Pipeline Initialized'
                echo "Build Number: ${env.BUILD_NUMBER}"
                echo "Docker Image: ${IMAGE_NAME}:${IMAGE_TAG}"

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
                echo 'Checking out source code...'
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
                echo 'Compiling Java application...'

                script {
                    if (isUnix()) {
                        sh '''
                            set -e
                            rm -rf out
                            mkdir -p out
                            javac -encoding UTF-8 -d out src/Main.java
                        '''
                    } else {
                        bat '''
                            if exist out rmdir /s /q out
                            mkdir out
                            javac -encoding UTF-8 -d out src\\Main.java || exit /b 1
                        '''
                    }
                }
            }
        }

        stage('Stage 4: Application Testing') {
            steps {
                echo 'Testing Java application...'

                script {
                    def output = ''

                    if (isUnix()) {
                        output = sh(
                            script: 'AUTOBUILD_TEST_MODE=true java -cp out Main',
                            returnStdout: true
                        ).trim()
                    } else {
                        output = bat(
                            script: '@echo off\r\nset AUTOBUILD_TEST_MODE=true\r\njava -cp out Main',
                            returnStdout: true
                        ).trim()
                    }

                    echo "Application Output:\n${output}"

                    def requiredLines = [
                        'Welcome to AutoBuild DevOps Project!',
                        'Application: AutoBuild',
                        'Status: Successfully Running',
                        'Deployment: Docker Container'
                    ]

                    for (String expected : requiredLines) {
                        if (!output.contains(expected)) {
                            error("Application test failed: ${expected}")
                        }
                    }

                    echo 'Application testing PASSED!'
                }
            }
        }

        stage('Stage 5: Docker Image Creation') {
            steps {
                echo "Building ${IMAGE_NAME}:${IMAGE_TAG}..."

                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            docker info
                            docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest .
                            docker images ${IMAGE_NAME}
                        """
                    } else {
                        bat """
                            docker info || exit /b 1
                            docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest . || exit /b 1
                            docker images ${IMAGE_NAME}
                        """
                    }
                }
            }
        }

        stage('Stage 6: Docker Container Execution') {
            steps {
                echo "Starting container on host port ${APP_PORT}..."

                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            docker rm -f ${CONTAINER_NAME} 2>/dev/null || true

                            docker run -d \
                                --name ${CONTAINER_NAME} \
                                -p ${APP_PORT}:${CONTAINER_PORT} \
                                -e BUILD_NUMBER=${IMAGE_TAG} \
                                ${IMAGE_NAME}:${IMAGE_TAG}

                            docker ps --filter name=${CONTAINER_NAME}
                        """
                    } else {
                        bat """
                            docker rm -f ${CONTAINER_NAME} >nul 2>&1
                            docker run -d --name ${CONTAINER_NAME} -p ${APP_PORT}:${CONTAINER_PORT} -e BUILD_NUMBER=${IMAGE_TAG} ${IMAGE_NAME}:${IMAGE_TAG} || exit /b 1
                            docker ps --filter name=${CONTAINER_NAME}
                        """
                    }
                }
            }
        }

        stage('Stage 7: Deployment Verification') {
            steps {
                echo 'Verifying Docker deployment...'

                script {
                    if (isUnix()) {
                        sh """
                            set -e
                            sleep 3

                            STATE=\$(docker inspect -f '{{.State.Running}}' ${CONTAINER_NAME})

                            if [ "\$STATE" != "true" ]; then
                                docker logs ${CONTAINER_NAME} || true
                                exit 1
                            fi

                            docker logs ${CONTAINER_NAME}

                            curl -sf http://localhost:${APP_PORT}/api/health
                        """
                    } else {
                        bat """
                            timeout /t 3 /nobreak >nul

                            for /f %%i in ('docker inspect -f "{{.State.Running}}" ${CONTAINER_NAME}') do set STATE=%%i

                            if /i not "%STATE%"=="true" (
                                docker logs ${CONTAINER_NAME}
                                exit /b 1
                            )

                            docker logs ${CONTAINER_NAME}

                            curl -sf http://localhost:${APP_PORT}/api/health || exit /b 1
                        """
                    }
                }
            }
        }

        stage('Stage 8: Pipeline Completion') {
            steps {
                echo '======================================'
                echo 'AutoBuild Pipeline Completed!'
                echo "Build Number: ${env.BUILD_NUMBER}"
                echo "Docker Image: ${IMAGE_NAME}:${IMAGE_TAG}"
                echo "Container: ${CONTAINER_NAME}"
                echo "Application URL: http://localhost:${APP_PORT}"
                echo 'Status: SUCCESS'
                echo '======================================'
            }
        }
    }

    post {
        success {
            echo "BUILD #${env.BUILD_NUMBER} SUCCESS!"
        }

        failure {
            echo "BUILD #${env.BUILD_NUMBER} FAILED!"
        }

        always {
            echo 'AutoBuild pipeline execution finished.'
        }
    }
}
