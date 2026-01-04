# 🪟 Jenkins Pipeline Setup on Windows

## 📋 Overview

This guide will help you set up a complete CI/CD pipeline for your Django Chat Application using Jenkins on Windows.

## 🛠️ Prerequisites

### 1. System Requirements
- **Windows 10/11** (64-bit)
- **Administrator privileges**
- **At least 8GB RAM**
- **20GB free disk space**

### 2. Required Software

#### a) Java Development Kit (JDK)
```powershell
# Download and install JDK 11 or later
# Visit: https://adoptium.net/
# Or use Chocolatey:
choco install openjdk --version=11

# Verify installation
java -version
```

#### b) Docker Desktop for Windows
```powershell
# Download Docker Desktop
# Visit: https://www.docker.com/products/docker-desktop/
# Or use Chocolatey:
choco install docker-desktop

# Start Docker Desktop after installation
```

#### c) Git for Windows
```powershell
# Download Git for Windows
# Visit: https://git-scm.com/download/win
# Or use Chocolatey:
choco install git

# Verify installation
git --version
```

#### d) Node.js (for frontend assets)
```powershell
# Download Node.js
# Visit: https://nodejs.org/
# Or use Chocolatey:
choco install nodejs

# Verify installation
node --version
npm --version
```

#### e) Python 3.11+
```powershell
# Download Python
# Visit: https://www.python.org/downloads/
# Or use Chocolatey:
choco install python --version=3.11

# Verify installation
python --version
pip --version
```

## 🚀 Jenkins Installation on Windows

### Option 1: Using Windows Installer (Recommended)

#### 1. Download Jenkins
```powershell
# Download Jenkins LTS Windows installer
# Visit: https://www.jenkins.io/download/
# Download: jenkins-2.426.2.zip (or latest version)
```

#### 2. Install Jenkins
1. **Extract the ZIP file** to `C:\Jenkins`
2. **Run `jenkins.exe`** as Administrator
3. **Follow the installation wizard**
4. **Choose installation directory**: `C:\Jenkins`
5. **Select "Install as Windows Service"**
6. **Set port**: `8080` (default)
7. **Create Jenkins user** (or use SYSTEM account)

#### 3. Start Jenkins Service
```powershell
# Start Jenkins service
net start jenkins

# Check service status
sc query jenkins

# Enable auto-start on boot
sc config jenkins start=auto
```

### Option 2: Using Chocolatey (Advanced)

```powershell
# Install Chocolatey if not present
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))

# Install Jenkins
choco install jenkins --params '/Port=8080'

# Start Jenkins
net start jenkins
```

### Option 3: Using Docker (Alternative)

```powershell
# Pull Jenkins image
docker pull jenkins/jenkins:lts

# Create Jenkins volume
mkdir C:\Jenkins\Home

# Run Jenkins container
docker run -d `
  --name jenkins `
  -p 8080:8080 `
  -p 50000:50000 `
  -v C:\Jenkins\Home:C:\Users\jenkins `
  -v /var/run/docker.sock:/var/run/docker.sock `
  jenkins/jenkins:lts
```

## 🔧 Initial Jenkins Configuration

### 1. Unlock Jenkins
1. **Open browser**: `http://localhost:8080`
2. **Get initial password**:
   ```powershell
   # For Windows service installation
   Get-Content C:\Jenkins\secrets\initialAdminPassword
   
   # For Docker installation
   docker logs jenkins
   ```
3. **Enter password** in Jenkins setup page
4. **Install suggested plugins**
5. **Create admin user**

### 2. Install Required Plugins

Go to **Manage Jenkins → Manage Plugins** and install:

#### Essential Plugins:
- **Pipeline** (for Jenkinsfile support)
- **Docker Pipeline** (for Docker integration)
- **Git** (for Git integration)
- **Slack Notification** (for notifications)
- **Email Extension** (for email notifications)
- **Blue Ocean** (for better pipeline visualization)
- **Credentials Binding** (for secret management)
- **HTML Publisher** (for coverage reports)
- **JUnit** (for test results)
- **Workspace Cleanup** (for clean builds)

## 🔐 Windows-Specific Configuration

### 1. Docker Integration on Windows

#### a) Docker Desktop Settings
1. **Open Docker Desktop**
2. **Go to Settings → Resources**
3. **Increase memory** to at least 4GB
4. **Increase disk space** to at least 64GB
5. **Enable "Expose daemon on tcp://localhost:2375"**
6. **Restart Docker Desktop**

#### b) Jenkins Docker Configuration
```powershell
# Add Jenkins user to Docker group (if using Docker Desktop)
# This is usually handled automatically by Docker Desktop

# Test Docker connection from Jenkins
docker version
docker info
```

### 2. Git Configuration

```powershell
# Configure Git for Jenkins
git config --global user.name "Jenkins"
git config --global user.email "jenkins@your-domain.com"

# Configure Git to handle line endings
git config --global core.autocrlf true
```

### 3. Environment Variables

```powershell
# Set environment variables for Jenkins
[Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Java\jdk-11", "Machine")
[Environment]::SetEnvironmentVariable("DOCKER_HOST", "npipe:////./pipe/docker_engine", "Machine")
[Environment]::SetEnvironmentVariable("COMPOSE_CONVERT_WINDOWS_PATHS", "1", "Machine")

# Restart Jenkins to apply changes
net stop jenkins
net start jenkins
```

## 🔧 Jenkins Pipeline Configuration

### 1. Create Pipeline Job

1. **Open Jenkins UI**: `http://localhost:8080`
2. **Click "New Item"**
3. **Enter item name**: `django-chat-pipeline`
4. **Select "Pipeline"**
5. **Click "OK"**

### 2. Configure Pipeline

#### General Settings:
- **Discard old builds**: Keep last 10 builds
- **GitHub project**: Check if using GitHub
- **GitHub URL**: `https://github.com/your-username/django-channels-example.git`

#### Pipeline Settings:
- **Definition**: Pipeline script from SCM
- **SCM**: Git
- **Repository URL**: `https://github.com/your-username/django-channels-example.git`
- **Branches to build**: `*/main */develop`
- **Script Path**: `Jenkinsfile`
- **Lightweight checkout**: Check

### 3. Windows-Specific Jenkinsfile

Create a Windows-compatible Jenkinsfile:

```groovy
pipeline {
    agent {
        label 'windows'
    }
    
    environment {
        DOCKER_REGISTRY = 'your-registry.com'
        DOCKER_IMAGE = 'django-chat-app'
        DOCKER_TAG = "${env.BUILD_NUMBER}"
        PYTHON_VERSION = '3.11'
        NODE_VERSION = '18'
        DJANGO_SETTINGS_MODULE = 'core.settings'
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
                }
                
                // Clean workspace
                cleanWs()
                
                // Checkout code
                checkout scm
                
                // Display git info
                bat '''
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
                
                bat '''
                    # Create virtual environment
                    python -m venv venv
                    
                    # Activate virtual environment
                    call venv\\Scripts\\activate.bat
                    
                    # Upgrade pip
                    python -m pip install --upgrade pip
                    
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
                
                bat '''
                    # Check Node.js installation
                    node --version
                    npm --version
                    
                    # Install npm dependencies (if package.json exists)
                    if exist package.json (
                        npm install
                    )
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
                        
                        bat '''
                            call venv\\Scripts\\activate.bat
                            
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
                        
                        bat '''
                            call venv\\Scripts\\activate.bat
                            
                            echo "🛡️ Running safety check for known vulnerabilities..."
                            safety check
                            
                            echo "🔍 Running bandit security linter..."
                            bandit -r . -f json -o bandit-report.json || true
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
                
                bat '''
                    call venv\\Scripts\\activate.bat
                    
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
                
                bat '''
                    call venv\\Scripts\\activate.bat
                    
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
                
                bat '''
                    call venv\\Scripts\\activate.bat
                    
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
                
                bat '''
                    # Build Docker image
                    docker build -t %DOCKER_REGISTRY%/%DOCKER_IMAGE%:%DOCKER_TAG% .
                    docker tag %DOCKER_REGISTRY%/%DOCKER_IMAGE%:%DOCKER_TAG% %DOCKER_REGISTRY%/%DOCKER_IMAGE%:latest
                    
                    echo "🏷️ Docker image built: %DOCKER_REGISTRY%/%DOCKER_IMAGE%:%DOCKER_TAG%"
                '''
            }
        }
        
        stage('Push Docker Image') {
            steps {
                script {
                    echo "📤 Pushing Docker image to registry"
                }
                
                withDockerRegistry([url: "https://${DOCKER_REGISTRY}", credentialsId: 'docker-registry-credentials']) {
                    bat '''
                        docker push %DOCKER_REGISTRY%/%DOCKER_IMAGE%:%DOCKER_TAG%
                        docker push %DOCKER_REGISTRY%/%DOCKER_IMAGE%:latest
                        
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
                
                bat '''
                    # Deploy to staging
                    docker-compose -f docker-compose.staging.yml down
                    docker-compose -f docker-compose.staging.yml pull
                    docker-compose -f docker-compose.staging.yml up -d
                    
                    # Wait for application to be ready
                    timeout /t 30
                    
                    # Health check
                    curl -f http://staging.your-domain.com/health/ || exit 1
                    
                    echo "✅ Staging deployment completed"
                '''
            }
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
                
                bat '''
                    # Deploy to production
                    docker-compose -f docker-compose.prod.yml down
                    docker-compose -f docker-compose.prod.yml pull
                    docker-compose -f docker-compose.prod.yml up -d
                    
                    # Wait for application to be ready
                    timeout /t 60
                    
                    # Health check
                    curl -f http://your-domain.com/health/ || exit 1
                    
                    echo "✅ Production deployment completed"
                '''
            }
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
                
                echo "${emoji} Build ${env.BUILD_NUMBER} - Status: ${status}"
            }
        }
        
        success {
            echo "🎉 Pipeline completed successfully!"
            
            // Archive artifacts
            archiveArtifacts artifacts: '**/htmlcov/**, **/test-results.xml, **/bandit-report.json', fingerprint: true
        }
        
        failure {
            echo "❌ Pipeline failed!"
        }
        
        unstable {
            echo "⚠️ Pipeline completed with warnings!"
        }
        
        aborted {
            echo "🛑 Pipeline was aborted!"
        }
    }
}
```

## 🔐 Windows Credentials Setup

### 1. Jenkins Credentials

Go to **Manage Jenkins → Manage Credentials → Global credentials** and add:

#### a) Docker Registry Credentials
- **Kind**: Username with password
- **ID**: `docker-registry-credentials`
- **Username**: Your Docker registry username
- **Password**: Your Docker registry password

#### b) Django Secret Key
- **Kind**: Secret text
- **ID**: `django-secret-key`
- **Secret**: Generate secure Django secret key
```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

#### c) Database Credentials
- **Kind**: Username with password
- **ID**: `db-user` (username) and `db-password` (password)

### 2. Windows Service Configuration

```powershell
# Configure Jenkins service to run with proper permissions
sc config jenkins obj= ".\JenkinsUser" password= "JenkinsPassword"

# Give Jenkins user Docker permissions
# Add Jenkins user to docker-users group (if using Docker Desktop)
```

## 🧪 Testing Pipeline on Windows

### 1. Manual Pipeline Run

1. **Go to Jenkins UI**
2. **Select your pipeline job**
3. **Click "Build Now"**
4. **Monitor progress** in console output

### 2. Debug Common Issues

#### Docker Permission Issues
```powershell
# Restart Docker Desktop
# Ensure Docker Desktop is running
docker version

# Check Docker daemon connection
docker info
```

#### Python Environment Issues
```powershell
# Check Python installation
python --version
pip --version

# Check virtual environment
dir venv\Scripts
```

#### Git Issues
```powershell
# Check Git configuration
git config --list

# Test Git operations
git status
git log --oneline -5
```

## 📊 Monitoring on Windows

### 1. Jenkins Logs
```powershell
# View Jenkins service logs
Get-EventLog -LogName Application -Source "Jenkins" -Newest 20

# Or check Jenkins log files
Get-Content C:\Jenkins\logs\jenkins.log -Tail 50
```

### 2. Windows Performance Monitor
```powershell
# Monitor system resources
Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 5
Get-Counter '\Memory\Available MBytes' -SampleInterval 5

# Monitor disk space
Get-PSDrive -PSProvider FileSystem
```

## 🔧 Windows-Specific Troubleshooting

### 1. Common Issues & Solutions

#### Docker Desktop Not Starting
```powershell
# Restart Docker Desktop
Stop-Process -Name "Docker Desktop" -Force
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
```

#### Jenkins Service Not Starting
```powershell
# Check Jenkins service status
sc query jenkins

# Start Jenkins service manually
net start jenkins

# Check Jenkins logs for errors
Get-EventLog -LogName Application -Source "Jenkins" -Newest 10
```

#### Path Issues
```powershell
# Check PATH environment variable
echo $env:PATH

# Add Python to PATH (if needed)
[Environment]::SetEnvironmentVariable("PATH", $env:PATH + ";C:\Python311\Scripts", "Machine")
```

#### Permission Issues
```powershell
# Run Jenkins as Administrator
# Or give Jenkins user proper permissions
icacls C:\Jenkins /grant Jenkins:(OI)(CI)F
```

### 2. Performance Optimization

#### Increase Jenkins Memory
```powershell
# Edit Jenkins service configuration
# Add JVM options to increase heap size
# In Jenkins service properties, add:
# -Xmx4g -Xms2g
```

#### Optimize Docker Resources
```powershell
# In Docker Desktop settings:
# - Increase RAM to 4GB+
# - Increase disk space to 64GB+
# - Enable WSL 2 integration
```

## 📱 Windows Development Workflow

### 1. Local Development
```powershell
# Activate virtual environment
venv\Scripts\activate

# Run development server
python manage.py runserver 8001

# Run WebSocket server
daphne -b 127.0.0.1 -p 8002 core.asgi:application
```

### 2. Testing Pipeline Changes
```powershell
# Test Jenkinsfile syntax
# Use Jenkins Pipeline Linter
# Upload Jenkinsfile to: https://jenkins.github.io/pipeline-linter/

# Test Docker build locally
docker build -t test-build .
docker run -p 8001:8001 test-build
```

## 🎉 Success Criteria

Your Windows Jenkins pipeline is successful when:
- ✅ Jenkins service runs without errors
- ✅ Pipeline executes all stages successfully
- ✅ Docker images build and push correctly
- ✅ Tests run and pass
- ✅ Code quality checks pass
- ✅ Security scans complete
- ✅ Deployments work for both environments
- ✅ Notifications are sent
- ✅ Health checks pass

---

**🪟 Your Django Chat Application is now ready for CI/CD on Windows with Jenkins!**
