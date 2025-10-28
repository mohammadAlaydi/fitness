# PowerShell Development environment setup script

Write-Host "🚀 AI Services Platform - Development Setup" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

# Check prerequisites
Write-Host ""
Write-Host "📋 Checking prerequisites..." -ForegroundColor Yellow

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js is not installed. Please install Node.js 20+" -ForegroundColor Red
    exit 1
}

if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    Write-Host "⚠️  pnpm is not installed. Installing..." -ForegroundColor Yellow
    npm install -g pnpm@9
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Docker is not installed. Please install Docker" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Prerequisites OK" -ForegroundColor Green

# Install dependencies
Write-Host ""
Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
pnpm install

# Setup environment files
Write-Host ""
Write-Host "🔧 Setting up environment files..." -ForegroundColor Yellow

if (-not (Test-Path ".env.local")) {
    Copy-Item .env.example .env.local
    Write-Host "✅ Created .env.local (please edit with your values)" -ForegroundColor Green
} else {
    Write-Host "⚠️  .env.local already exists, skipping" -ForegroundColor Yellow
}

if (-not (Test-Path "services/api/.env")) {
    Copy-Item services/api/.env.example services/api/.env
    Write-Host "✅ Created services/api/.env (please edit with your values)" -ForegroundColor Green
} else {
    Write-Host "⚠️  services/api/.env already exists, skipping" -ForegroundColor Yellow
}

if (-not (Test-Path "apps/web/.env.local")) {
    Copy-Item apps/web/.env.local.example apps/web/.env.local
    Write-Host "✅ Created apps/web/.env.local (please edit with your values)" -ForegroundColor Green
} else {
    Write-Host "⚠️  apps/web/.env.local already exists, skipping" -ForegroundColor Yellow
}

# Start infrastructure
Write-Host ""
Write-Host "🐳 Starting Docker infrastructure..." -ForegroundColor Yellow
Set-Location infra
docker compose up -d
Set-Location ..

Write-Host ""
Write-Host "⏳ Waiting for services to be ready..." -ForegroundColor Yellow
Start-Sleep -Seconds 10

# Check service health
Write-Host ""
Write-Host "🏥 Checking service health..." -ForegroundColor Yellow

$services = docker compose -f infra/docker-compose.yml ps

if ($services -match "redis.*Up") {
    Write-Host "✅ Redis is running" -ForegroundColor Green
} else {
    Write-Host "❌ Redis failed to start" -ForegroundColor Red
}

if ($services -match "minio.*Up") {
    Write-Host "✅ MinIO is running" -ForegroundColor Green
} else {
    Write-Host "❌ MinIO failed to start" -ForegroundColor Red
}

if ($services -match "n8n.*Up") {
    Write-Host "✅ n8n is running" -ForegroundColor Green
} else {
    Write-Host "❌ n8n failed to start" -ForegroundColor Red
}

# Display next steps
Write-Host ""
Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "✨ Setup complete!" -ForegroundColor Green
Write-Host ""
Write-Host "📝 Next steps:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Edit environment files with your credentials:"
Write-Host "   - .env.local"
Write-Host "   - services/api/.env"
Write-Host "   - apps/web/.env.local"
Write-Host ""
Write-Host "2. Set up Supabase:"
Write-Host "   - Create project at https://app.supabase.com"
Write-Host "   - Run SQL migrations from services/api/src/db/sql/"
Write-Host "   - Copy connection details to .env files"
Write-Host ""
Write-Host "3. Get API keys:"
Write-Host "   - OpenAI: https://platform.openai.com/api-keys"
Write-Host "   - Redis: https://upstash.com (or use local redis://localhost:6379)"
Write-Host ""
Write-Host "4. Start development servers:"
Write-Host "   Terminal 1: cd services/api; pnpm dev"
Write-Host "   Terminal 2: cd apps/web; pnpm dev"
Write-Host ""
Write-Host "5. Access services:"
Write-Host "   - Web: http://localhost:3000"
Write-Host "   - API: http://localhost:3001"
Write-Host "   - MinIO Console: http://localhost:9001 (minioadmin/minioadmin)"
Write-Host "   - n8n: http://localhost:5678 (admin/admin123)"
Write-Host ""
Write-Host "📚 Documentation:"
Write-Host "   - Setup Guide: SETUP.md"
Write-Host "   - Architecture: ARCHITECTURE.md"
Write-Host "   - Status: IMPLEMENTATION_STATUS.md"
Write-Host ""
Write-Host "Happy coding! 🎉" -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

