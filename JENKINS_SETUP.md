# 🚀 Jenkins Pipeline Setup Guide

## 📋 Overview

This guide will help you set up a complete CI/CD pipeline for your Django Chat Application using Jenkins.

## 🛠️ Prerequisites

### 1. Jenkins Server Setup
```bash
# Install Jenkins (Ubuntu/Debian)
wget -q -O - https://pkg.jenkins.io/debian/jenkins.io.key | sudo apt-key add -
sudo sh -c 'echo deb https://pkg.jenkins.io/debian-stable binary/ > /etc/apt/sources.list.d/jenkins.list'
sudo apt-get update
sudo apt-get install jenkins

# Start Jenkins
sudo systemctl start jenkins
sudo systemctl enable jenkins

# Get initial admin password
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

### 2. Required Jenkins Plugins
Install these plugins via Jenkins UI → Manage Jenkins → Manage Plugins:
- **Pipeline** (for Jenkinsfile support)
- **Docker Pipeline** (for Docker integration)
- **Git** (for Git integration)
- **Slack Notification** (for notifications)
- **Email Extension** (for email notifications)
- **Blue Ocean** (for better pipeline visualization)
- **Credentials Binding** (for secret management)
- **HTML Publisher** (for coverage reports)
- **JUnit** (for test results)

### 3. Docker Setup
```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Add Jenkins user to docker group
sudo usermod -aG docker jenkins
```

## 🔧 Configuration Steps

### 1. Set Up Jenkins Credentials

Go to **Manage Jenkins → Manage Credentials → Global credentials** and add:

#### a) Docker Registry Credentials
- **Kind**: Username with password
- **ID**: `docker-registry-credentials`
- **Username**: Your Docker registry username
- **Password**: Your Docker registry password

#### b) Django Secret Key
- **Kind**: Secret text
- **ID**: `django-secret-key`
- **Secret**: Generate a secure Django secret key
```bash
python -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())'
```

#### c) Database Credentials
- **Kind**: Username with password
- **ID**: `db-user` (username) and `db-password` (password)
- **Username**: Your database username
- **Password**: Your database password

#### d) Slack Webhook
- **Kind**: Secret text
- **ID**: `slack-webhook-url`
- **Secret**: Your Slack incoming webhook URL

### 2. Configure Jenkins Pipeline

1. **Create New Item** → **Pipeline**
2. **Pipeline Configuration**:
   - **Definition**: Pipeline script from SCM
   - **SCM**: Git
   - **Repository URL**: `https://github.com/your-username/django-channels-example.git`
   - **Branches to build**: `*/main */develop`
   - **Script Path**: `Jenkinsfile`

### 3. Environment Variables Setup

Create environment-specific settings files:

#### Staging Settings (`core/settings_staging.py`)
```python
from .settings import *

DEBUG = True
ALLOWED_HOSTS = ['staging.your-domain.com', '127.0.0.1', 'localhost']
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.environ.get('DB_NAME', 'django_chat_staging'),
        'USER': os.environ.get('DB_USER'),
        'PASSWORD': os.environ.get('DB_PASSWORD'),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': '5432',
    }
}
```

#### Production Settings (`core/settings_production.py`)
```python
from .settings import *

DEBUG = False
ALLOWED_HOSTS = os.environ.get('ALLOWED_HOSTS', '').split(',')
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 31536000
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True

# Database
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.environ.get('DB_NAME', 'django_chat_prod'),
        'USER': os.environ.get('DB_USER'),
        'PASSWORD': os.environ.get('DB_PASSWORD'),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': '5432',
    }
}

# Redis
CHANNEL_LAYERS = {
    'default': {
        'BACKEND': 'channels_redis.core.RedisChannelLayer',
        'CONFIG': {
            'hosts': [os.environ.get('REDIS_URL', 'redis://localhost:6379/0')],
        },
    },
}
```

### 4. Nginx Configuration

Create `nginx/staging.conf`:
```nginx
upstream django {
    server web:8001;
}

server {
    listen 80;
    server_name staging.your-domain.com;
    
    client_max_body_size 100M;
    
    location /static/ {
        alias /var/www/static/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    
    location /media/ {
        alias /var/www/media/;
        expires 30d;
        add_header Cache-Control "public, immutable";
    }
    
    location / {
        proxy_pass http://django;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # WebSocket support
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    
    location /health/ {
        proxy_pass http://django/health/;
        access_log off;
    }
}
```

### 5. Environment Files

Create `.env.staging`:
```bash
SECRET_KEY=your-staging-secret-key
DB_USER=postgres
DB_PASSWORD=your-staging-db-password
DB_HOST=db
DB_NAME=django_chat_staging
REDIS_URL=redis://redis:6379/0
```

Create `.env.production`:
```bash
SECRET_KEY=your-production-secret-key
DB_USER=postgres
DB_PASSWORD=your-production-db-password
DB_HOST=db
DB_NAME=django_chat_prod
REDIS_URL=redis://redis:6379/0
ALLOWED_HOSTS=your-domain.com,www.your-domain.com
```

## 🚀 Pipeline Features

### ✅ Automated Testing
- **Unit Tests**: Django test suite with pytest
- **Integration Tests**: API and WebSocket tests
- **Coverage Reports**: HTML and XML coverage reports
- **Performance Tests**: Locust load testing (optional)

### ✅ Code Quality
- **Linting**: flake8 for Python code style
- **Formatting**: black and isort checks
- **Security**: safety and bandit security scanning
- **Type Checking**: mypy static type analysis

### ✅ Deployment
- **Staging**: Automatic deployment on `develop` branch
- **Production**: Manual approval required on `main` branch
- **Rollback**: Easy rollback with Docker tags
- **Health Checks**: Comprehensive health monitoring

### ✅ Notifications
- **Slack**: Real-time deployment notifications
- **Email**: Detailed failure reports
- **Build Status**: Visual indicators in Jenkins

## 🔄 Pipeline Workflow

```
┌─────────────────┐
│   Checkout     │
└─────────┬───────┘
          │
┌─────────▼───────┐
│  Setup Env      │
│  (Python/Node) │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Code Quality    │
│ (Lint/Security) │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Database Setup  │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Run Tests       │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Build Docker    │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Push Image     │
└─────────┬───────┘
          │
┌─────────▼───────┐
│ Deploy         │
│ (Staging/Prod) │
└─────────────────┘
```

## 🧪 Testing the Pipeline

### 1. Test Locally
```bash
# Install Jenkins CLI
java -jar jenkins-cli.jar -s http://localhost:8080/ groovy =

# Test pipeline syntax
java -jar jenkins-cli.jar -s http://localhost:8080/ validate-jenkinsfile < Jenkinsfile
```

### 2. Monitor Pipeline
- **Blue Ocean**: Visual pipeline interface
- **Console Output**: Detailed logs
- **Test Results**: JUnit reports
- **Coverage**: HTML coverage reports

## 🔧 Troubleshooting

### Common Issues

#### Docker Permission Errors
```bash
# Fix Docker permissions
sudo chown -R jenkins:jenkins /var/run/docker.sock
sudo usermod -aG docker jenkins
```

#### Node.js Installation Issues
```bash
# Install Node.js via NVM (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 18
nvm use 18
```

#### Database Connection Issues
```bash
# Check database connectivity
docker-compose -f docker-compose.staging.yml exec db psql -U postgres -d django_chat_staging
```

#### Redis Connection Issues
```bash
# Check Redis connectivity
docker-compose -f docker-compose.staging.yml exec redis redis-cli ping
```

### Debug Commands
```bash
# Check Jenkins logs
sudo journalctl -u jenkins -f

# Check Docker containers
docker ps -a
docker logs <container-name>

# Check system resources
free -h
df -h
```

## 📊 Monitoring & Metrics

### 1. Jenkins Metrics
- Build success rate
- Average build time
- Test coverage trends
- Security scan results

### 2. Application Metrics
- Response times
- Error rates
- Database performance
- WebSocket connections

### 3. Infrastructure Metrics
- CPU/Memory usage
- Disk space
- Network traffic
- Container health

## 🔒 Security Best Practices

### 1. Jenkins Security
- Enable security matrix
- Use role-based access control
- Regularly update Jenkins
- Scan for vulnerabilities

### 2. Pipeline Security
- Never hardcode secrets
- Use credential binding
- Scan dependencies regularly
- Enable security scanning

### 3. Deployment Security
- Use HTTPS everywhere
- Implement rate limiting
- Regular security updates
- Monitor access logs

## 📚 Additional Resources

- [Jenkins Pipeline Documentation](https://jenkins.io/doc/book/pipeline/)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
- [Django Deployment Guide](https://docs.djangoproject.com/en/stable/howto/deployment/)
- [Channels Deployment](https://channels.readthedocs.io/en/stable/deploying/)

## 🎉 Success Criteria

Your pipeline is successful when:
- ✅ All tests pass consistently
- ✅ Code quality checks pass
- ✅ Security scans are clean
- ✅ Docker images build and push
- ✅ Deployments complete successfully
- ✅ Health checks pass
- ✅ Notifications are sent
- ✅ Rollback procedures work

---

**🚀 Your Django Chat Application is now ready for production deployment with a robust CI/CD pipeline!**
