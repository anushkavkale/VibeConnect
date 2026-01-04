pipeline {
    agent any
    
    environment {
        DOCKER_REGISTRY = 'docker.io/your-dockerhub-username'
        DOCKER_IMAGE = 'django-chat-app'
        DOCKER_TAG = "${env.BUILD_NUMBER}"
        PYTHON_VERSION = '3.11'
        NODE_VERSION = '18'
        DJANGO_SETTINGS_MODULE = 'core.settings'
        // Temporary hardcoded values - replace with credentials in production
        SECRET_KEY = 'your-temp-secret-key-here'
        DB_HOST = 'localhost'
        DB_USER = 'your-db-user'
        DB_PASSWORD = 'your-db-password'
    }
    
    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }
    
    stages {
        
        stage('Checkout') {
            steps {
                script {
                    echo "🚀 Starting Pipeline for Django Chat Application"
                    echo "📦 Build Number: ${env.BUILD_NUMBER}"
                    echo "🌿 Branch: ${env.BRANCH_NAME}"
                    echo "👤 Commit: ${env.COMMIT_ID}"
                }
                
                // Clean workspace
                cleanWs()
                
                // Checkout code
                checkout scm
                
                // Display git info
                sh '''
                    echo "📋 Git Information:"
                    git --version
                    git log --oneline -5
                    git status
                '''
            }
        }
        
        stage('Setup Python Environment') {
            steps {
                script {
                    echo "🐍 Setting up Python ${PYTHON_VERSION} environment"
                }
                
                sh '''
                    # Create virtual environment
                    python${PYTHON_VERSION} -m venv venv
                    
                    # Activate virtual environment
                    source venv/bin/activate
                    
                    # Upgrade pip
                    pip install --upgrade pip
                    
                    # Install requirements
                    pip install -r requirements.txt
                    
                    # Install development dependencies
                    pip install pytest pytest-django pytest-cov flake8 black isort safety bandit
                '''
            }
        }
        
        stage('Setup Node.js Environment') {
            steps {
                script {
                    echo "📦 Setting up Node.js ${NODE_VERSION} for frontend assets"
                }
                
                sh '''
                    # Install Node.js if not present
                    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | sudo -E bash -
                    sudo apt-get install -y nodejs
                    
                    # Install npm dependencies (if package.json exists)
                    if [ -f package.json ]; then
                        npm install
                    fi
                '''
            }
        }
        
        stage('Code Quality Checks') {
            parallel {
                stage('Python Linting') {
                    steps {
                        script {
                            echo "🔍 Running Python code quality checks"
                        }
                        
                        sh '''
                            source venv/bin/activate
                            
                            echo "📊 Running flake8..."
                            flake8 . --count --select=E9,F63,F7,F82 --show-source --statistics
                            flake8 . --count --exit-zero --max-complexity=10 --max-line-length=127 --statistics
                            
                            echo "🎨 Running black code formatter check..."
                            black --check --diff .
                            
                            echo "📚 Running isort import sorting check..."
                            isort --check-only --diff .
                        '''
                    }
                }
                
                stage('Security Scanning') {
                    steps {
                        script {
                            echo "🔒 Running security scans"
                        }
                        
                        sh '''
                            source venv/bin/activate
                            
                            echo "🛡️ Running safety check for known vulnerabilities..."
                            safety check
                            
                            echo "🔍 Running bandit security linter..."
                            bandit -r . -f json -o bandit-report.json || true
                            
                            echo "📋 Generating security report..."
                            cat bandit-report.json | jq . || echo "Bandit report generated"
                        '''
                        
                        // Archive security report
                        archiveArtifacts artifacts: 'bandit-report.json', fingerprint: true
                    }
                }
            }
        }
        
        stage('Database Setup') {
            steps {
                script {
                    echo "🗄️ Setting up database"
                }
                
                sh '''
                    source venv/bin/activate
                    
                    # Create database if it doesn't exist
                    python manage.py dbshell --command "
                        CREATE DATABASE IF NOT EXISTS django_chat_db;
                    " || echo "Database already exists or creation failed"
                    
                    # Run migrations
                    echo "🔄 Running database migrations..."
                    python manage.py makemigrations --noinput
                    python manage.py migrate --noinput
                    
                    # Create superuser if needed
                    echo "👤 Creating superuser..."
                    python manage.py shell << EOF
from django.contrib.auth import get_user_model
User = get_user_model()
if not User.objects.filter(username='admin').exists():
    User.objects.create_superuser('admin', 'admin@example.com', 'admin123')
    print('Superuser created successfully')
else:
    print('Superuser already exists')
EOF
                '''
            }
        }
        
        stage('Run Tests') {
            steps {
                script {
                    echo "🧪 Running test suite"
                }
                
                sh '''
                    source venv/bin/activate
                    
                    # Run Django tests with coverage
                    echo "📊 Running unit tests with coverage..."
                    pytest --cov=chat --cov=core --cov-report=xml --cov-report=html --cov-report=term-missing
                    
                    # Run integration tests
                    echo "🔗 Running integration tests..."
                    python manage.py test chat.tests.integration
                    
                    # Run WebSocket tests
                    echo "🌐 Running WebSocket tests..."
                    python manage.py test chat.tests.websockets
                '''
                
                // Publish test results
                publishHTML([
                    allowMissing: false,
                    alwaysLinkToLastBuild: true,
                    keepAll: true,
                    reportDir: 'htmlcov',
                    reportFiles: 'index.html',
                    reportName: 'Coverage Report'
                ])
                
                // Publish JUnit test results
                junit 'test-results.xml'
            }
        }
        
        stage('Collect Static Files') {
            steps {
                script {
                    echo "📦 Collecting static files"
                }
                
                sh '''
                    source venv/bin/activate
                    
                    # Collect static files
                    python manage.py collectstatic --noinput --clear
                    
                    # Compress static files
                    python manage.py compress --extension=.html,.css,.js
                    
                    echo "✅ Static files collected successfully"
                '''
            }
        }
        
        stage('Build Docker Image') {
            steps {
                script {
                    echo "🐳 Building Docker image"
                }
                
                sh '''
                    # Build Docker image
                    docker build -t ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:${DOCKER_TAG} .
                    docker tag ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:${DOCKER_TAG} ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:latest
                    
                    echo "🏷️ Docker image built: ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:${DOCKER_TAG}"
                '''
            }
        }
        
        stage('Push Docker Image') {
            steps {
                script {
                    echo "📤 Pushing Docker image to registry"
                }
                
                withDockerRegistry([url: "https://${DOCKER_REGISTRY}", credentialsId: 'docker-registry-credentials']) {
                    sh '''
                        docker push ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:${DOCKER_TAG}
                        docker push ${DOCKER_REGISTRY}/${DOCKER_IMAGE}:latest
                        
                        echo "✅ Docker image pushed successfully"
                    '''
                }
            }
        }
        
        stage('Deploy to Staging') {
            when {
                branch 'develop'
            }
            steps {
                script {
                    echo "🚀 Deploying to staging environment"
                }
                
                sh '''
                    # Deploy to staging
                    docker-compose -f docker-compose.staging.yml down
                    docker-compose -f docker-compose.staging.yml pull
                    docker-compose -f docker-compose.staging.yml up -d
                    
                    # Wait for application to be ready
                    sleep 30
                    
                    # Health check
                    curl -f http://staging.your-domain.com/health/ || exit 1
                    
                    echo "✅ Staging deployment completed"
                '''
            }
            
            // Notify staging deployment
            slackSend(
                channel: '#deployments',
                color: 'warning',
                message: "🚀 *Staging Deployment*\\nBranch: `${env.BRANCH_NAME}`\\nBuild: `${env.BUILD_NUMBER}`\\nStatus: ✅ Success"
            )
        }
        
        stage('Deploy to Production') {
            when {
                branch 'main'
            }
            input {
                message "Deploy to production?",
                ok "Deploy"
            }
            steps {
                script {
                    echo "🌟 Deploying to production environment"
                }
                
                sh '''
                    # Deploy to production
                    docker-compose -f docker-compose.prod.yml down
                    docker-compose -f docker-compose.prod.yml pull
                    docker-compose -f docker-compose.prod.yml up -d
                    
                    # Wait for application to be ready
                    sleep 60
                    
                    # Health check
                    curl -f http://your-domain.com/health/ || exit 1
                    
                    echo "✅ Production deployment completed"
                '''
            }
            
            // Notify production deployment
            slackSend(
                channel: '#deployments',
                color: 'good',
                message: "🌟 *Production Deployment*\\nBranch: `${env.BRANCH_NAME}`\\nBuild: `${env.BUILD_NUMBER}`\\nStatus: ✅ Success"
            )
        }
    }
    
    post {
        always {
            // Clean up workspace
            cleanWs()
            
            // Send completion notification
            script {
                def status = currentBuild.result ?: 'SUCCESS'
                def color = status == 'SUCCESS' ? 'good' : status == 'FAILURE' ? 'danger' : 'warning'
                def emoji = status == 'SUCCESS' ? '✅' : status == 'FAILURE' ? '❌' : '⚠️'
                
                slackSend(
                    channel: '#ci-cd',
                    color: color,
                    message: "${emoji} *Build ${env.BUILD_NUMBER}*\\nBranch: `${env.BRANCH_NAME}`\\nStatus: `${status}`\\nDuration: `${currentBuild.durationString}`"
                )
            }
        }
        
        success {
            echo "🎉 Pipeline completed successfully!"
            
            // Archive artifacts
            archiveArtifacts artifacts: '**/htmlcov/**, **/test-results.xml, **/bandit-report.json', fingerprint: true
        }
        
        failure {
            echo "❌ Pipeline failed!"
            
            // Send detailed failure notification
            mail to: 'dev-team@your-domain.com',
                subject: "❌ Build Failed: ${env.JOB_NAME} - ${env.BUILD_NUMBER}",
                body: """
                    <h2>Build Failure Details</h2>
                    <p><strong>Job:</strong> ${env.JOB_NAME}</p>
                    <p><strong>Build:</strong> ${env.BUILD_NUMBER}</p>
                    <p><strong>Branch:</strong> ${env.BRANCH_NAME}</p>
                    <p><strong>Commit:</strong> ${env.COMMIT_ID}</p>
                    <p><strong>Duration:</strong> ${currentBuild.durationString}</p>
                    <p><strong>View:</strong> <a href="${env.BUILD_URL}">Build Details</a></p>
                """
        }
        
        unstable {
            echo "⚠️ Pipeline completed with warnings!"
        }
        
        aborted {
            echo "🛑 Pipeline was aborted!"
        }
    }
}
