# 🪟 Jenkins Windows Installation Script
# This script automates Jenkins installation on Windows

param(
    [switch]$SkipDocker,
    [switch]$SkipNode,
    [switch]$SkipPython,
    [string]$InstallPath = "C:\Jenkins",
    [string]$JavaVersion = "11"
)

Write-Host "🚀 Starting Jenkins Installation on Windows" -ForegroundColor Green
Write-Host "======================================" -ForegroundColor Yellow

# Check if running as Administrator
if (-NOT ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent().IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "❌ Please run this script as Administrator!" -ForegroundColor Red
    exit 1
}

# Function to check if command exists
function Test-Command {
    param($Command)
    try {
        Get-Command $Command -ErrorAction Stop | Out-Null
        return $true
    }
    catch {
        return $false
    }
}

# Function to install Chocolatey if not present
function Install-Chocolatey {
    if (-NOT (Test-Command choco)) {
        Write-Host "📦 Installing Chocolatey..." -ForegroundColor Yellow
        Set-ExecutionPolicy Bypass -Scope Process -Force
        [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072
        iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
        refreshenv
    } else {
        Write-Host "✅ Chocolatey already installed" -ForegroundColor Green
    }
}

# Function to install Java
function Install-Java {
    if (-NOT (Test-Command java)) {
        Write-Host "☕ Installing Java $JavaVersion..." -ForegroundColor Yellow
        choco install openjdk --version=$JavaVersion -y
        refreshenv
    } else {
        Write-Host "✅ Java already installed" -ForegroundColor Green
        java -version
    }
}

# Function to install Docker Desktop
function Install-Docker {
    if (-NOT (Test-Command docker)) {
        Write-Host "🐳 Installing Docker Desktop..." -ForegroundColor Yellow
        choco install docker-desktop -y
        
        Write-Host "🔄 Starting Docker Desktop..." -ForegroundColor Yellow
        Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
        
        Write-Host "⏳ Waiting for Docker to start..." -ForegroundColor Yellow
        Start-Sleep -Seconds 30
        
        # Test Docker connection
        $maxAttempts = 10
        $attempt = 0
        while ($attempt -lt $maxAttempts) {
            try {
                docker version | Out-Null
                Write-Host "✅ Docker is running!" -ForegroundColor Green
                break
            }
            catch {
                $attempt++
                Write-Host "⏳ Waiting for Docker... (attempt $attempt/$maxAttempts)" -ForegroundColor Yellow
                Start-Sleep -Seconds 10
            }
        }
    } else {
        Write-Host "✅ Docker already installed" -ForegroundColor Green
        docker version
    }
}

# Function to install Git
function Install-Git {
    if (-NOT (Test-Command git)) {
        Write-Host "📚 Installing Git..." -ForegroundColor Yellow
        choco install git -y
        refreshenv
    } else {
        Write-Host "✅ Git already installed" -ForegroundColor Green
        git --version
    }
}

# Function to install Node.js
function Install-NodeJS {
    if (-NOT (Test-Command node)) {
        Write-Host "📦 Installing Node.js..." -ForegroundColor Yellow
        choco install nodejs -y
        refreshenv
    } else {
        Write-Host "✅ Node.js already installed" -ForegroundColor Green
        node --version
        npm --version
    }
}

# Function to install Python
function Install-Python {
    if (-NOT (Test-Command python)) {
        Write-Host "🐍 Installing Python..." -ForegroundColor Yellow
        choco install python --version=3.11 -y
        refreshenv
    } else {
        Write-Host "✅ Python already installed" -ForegroundColor Green
        python --version
        pip --version
    }
}

# Function to install Jenkins
function Install-Jenkins {
    Write-Host "🪟 Installing Jenkins..." -ForegroundColor Yellow
    
    # Create installation directory
    if (-NOT (Test-Path $InstallPath)) {
        New-Item -ItemType Directory -Path $InstallPath -Force
    }
    
    # Download Jenkins
    $jenkinsUrl = "https://get.jenkins.io/windows/stable/jenkins-2.426.2.zip"
    $jenkinsZip = "$InstallPath\jenkins.zip"
    
    Write-Host "📥 Downloading Jenkins..." -ForegroundColor Yellow
    Invoke-WebRequest -Uri $jenkinsUrl -OutFile $jenkinsZip
    
    # Extract Jenkins
    Write-Host "📂 Extracting Jenkins..." -ForegroundColor Yellow
    Expand-Archive -Path $jenkinsZip -DestinationPath $InstallPath -Force
    
    # Clean up zip file
    Remove-Item $jenkinsZip -Force
    
    # Create Jenkins service
    Write-Host "🔧 Creating Jenkins service..." -ForegroundColor Yellow
    $jenkinsExe = "$InstallPath\jenkins.exe"
    
    # Install Jenkins as Windows service
    Start-Process -FilePath $jenkinsExe -ArgumentList "install" -Wait -Verb RunAs
    
    # Configure Jenkins service
    Write-Host "⚙️ Configuring Jenkins service..." -ForegroundColor Yellow
    & sc.exe config jenkins start=auto
    & sc.exe config jenkins obj= ".\LocalSystem"
    
    # Start Jenkins service
    Write-Host "🚀 Starting Jenkins service..." -ForegroundColor Yellow
    Start-Service -Name jenkins
    
    # Wait for service to start
    Start-Sleep -Seconds 10
    
    # Check service status
    $service = Get-Service -Name jenkins
    if ($service.Status -eq 'Running') {
        Write-Host "✅ Jenkins service started successfully!" -ForegroundColor Green
    } else {
        Write-Host "❌ Failed to start Jenkins service" -ForegroundColor Red
        Write-Host "Status: $($service.Status)" -ForegroundColor Red
    }
}

# Function to configure Windows Firewall
function Configure-Firewall {
    Write-Host "🔥 Configuring Windows Firewall..." -ForegroundColor Yellow
    
    # Allow Jenkins port 8080
    New-NetFirewallRule -DisplayName "Jenkins HTTP" -Direction Inbound -Port 8080 -Protocol TCP -Action Allow
    New-NetFirewallRule -DisplayName "Jenkins HTTPS" -Direction Inbound -Port 8443 -Protocol TCP -Action Allow
    
    # Allow Docker ports if Docker is installed
    if (Test-Command docker) {
        New-NetFirewallRule -DisplayName "Docker" -Direction Inbound -Port 2375 -Protocol TCP -Action Allow
    }
    
    Write-Host "✅ Firewall configured" -ForegroundColor Green
}

# Function to setup environment variables
function Set-EnvironmentVariables {
    Write-Host "🌍 Setting environment variables..." -ForegroundColor Yellow
    
    # Set JAVA_HOME
    $javaPath = (Get-Command java).Source | Split-Path -Parent
    [Environment]::SetEnvironmentVariable("JAVA_HOME", $javaPath, "Machine")
    
    # Add Python to PATH
    $pythonPath = (Get-Command python).Source | Split-Path -Parent
    $currentPath = [Environment]::GetEnvironmentVariable("PATH", "Machine")
    if ($currentPath -notlike "*$pythonPath*") {
        [Environment]::SetEnvironmentVariable("PATH", $currentPath + ";$pythonPath", "Machine")
    }
    
    # Set Docker environment variables
    [Environment]::SetEnvironmentVariable("DOCKER_HOST", "npipe:////./pipe/docker_engine", "Machine")
    [Environment]::SetEnvironmentVariable("COMPOSE_CONVERT_WINDOWS_PATHS", "1", "Machine")
    
    Write-Host "✅ Environment variables set" -ForegroundColor Green
}

# Function to get initial admin password
function Get-JenkinsPassword {
    Write-Host "🔑 Getting Jenkins initial admin password..." -ForegroundColor Yellow
    
    $passwordFile = "$InstallPath\secrets\initialAdminPassword"
    
    if (Test-Path $passwordFile) {
        $password = Get-Content $passwordFile
        Write-Host "🎉 Jenkins is ready!" -ForegroundColor Green
        Write-Host "📋 Initial Admin Password: $password" -ForegroundColor Cyan
        Write-Host "🌐 Open http://localhost:8080 in your browser" -ForegroundColor Cyan
        Write-Host "📝 Use the password above to unlock Jenkins" -ForegroundColor Cyan
    } else {
        Write-Host "⚠️ Could not find initial password file" -ForegroundColor Yellow
        Write-Host "📁 Check: $passwordFile" -ForegroundColor Yellow
    }
}

# Main installation process
try {
    Write-Host "🔧 Starting installation process..." -ForegroundColor Green
    
    # Install Chocolatey
    Install-Chocolatey
    
    # Install prerequisites
    Install-Java
    Install-Git
    
    if (-NOT $SkipDocker) {
        Install-Docker
    }
    
    if (-NOT $SkipNode) {
        Install-NodeJS
    }
    
    if (-NOT $SkipPython) {
        Install-Python
    }
    
    # Install Jenkins
    Install-Jenkins
    
    # Configure system
    Configure-Firewall
    Set-EnvironmentVariables
    
    # Get initial password
    Get-JenkinsPassword
    
    Write-Host "🎉 Jenkins installation completed successfully!" -ForegroundColor Green
    Write-Host "======================================" -ForegroundColor Yellow
    Write-Host "📋 Next Steps:" -ForegroundColor Cyan
    Write-Host "1. Open http://localhost:8080" -ForegroundColor White
    Write-Host "2. Enter the initial admin password" -ForegroundColor White
    Write-Host "3. Install required plugins" -ForegroundColor White
    Write-Host "4. Create your pipeline job" -ForegroundColor White
    Write-Host "======================================" -ForegroundColor Yellow
}
catch {
    Write-Host "❌ Installation failed: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Open Jenkins in default browser
Start-Process "http://localhost:8080"
