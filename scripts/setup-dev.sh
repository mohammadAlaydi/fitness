#!/bin/bash
# Development environment setup script

set -e

echo "🚀 AI Services Platform - Development Setup"
echo "============================================="

# Check prerequisites
echo ""
echo "📋 Checking prerequisites..."

if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 20+"
    exit 1
fi

if ! command -v pnpm &> /dev/null; then
    echo "⚠️  pnpm is not installed. Installing..."
    npm install -g pnpm@9
fi

if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker"
    exit 1
fi

echo "✅ Prerequisites OK"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
pnpm install

# Setup environment files
echo ""
echo "🔧 Setting up environment files..."

if [ ! -f ".env.local" ]; then
    cp .env.example .env.local
    echo "✅ Created .env.local (please edit with your values)"
else
    echo "⚠️  .env.local already exists, skipping"
fi

if [ ! -f "services/api/.env" ]; then
    cp services/api/.env.example services/api/.env
    echo "✅ Created services/api/.env (please edit with your values)"
else
    echo "⚠️  services/api/.env already exists, skipping"
fi

if [ ! -f "apps/web/.env.local" ]; then
    cp apps/web/.env.local.example apps/web/.env.local
    echo "✅ Created apps/web/.env.local (please edit with your values)"
else
    echo "⚠️  apps/web/.env.local already exists, skipping"
fi

# Start infrastructure
echo ""
echo "🐳 Starting Docker infrastructure..."
cd infra
docker compose up -d
cd ..

echo ""
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check service health
echo ""
echo "🏥 Checking service health..."

if docker compose -f infra/docker-compose.yml ps | grep -q "redis.*Up"; then
    echo "✅ Redis is running"
else
    echo "❌ Redis failed to start"
fi

if docker compose -f infra/docker-compose.yml ps | grep -q "minio.*Up"; then
    echo "✅ MinIO is running"
else
    echo "❌ MinIO failed to start"
fi

if docker compose -f infra/docker-compose.yml ps | grep -q "n8n.*Up"; then
    echo "✅ n8n is running"
else
    echo "❌ n8n failed to start"
fi

# Display next steps
echo ""
echo "============================================="
echo "✨ Setup complete!"
echo ""
echo "📝 Next steps:"
echo ""
echo "1. Edit environment files with your credentials:"
echo "   - .env.local"
echo "   - services/api/.env"
echo "   - apps/web/.env.local"
echo ""
echo "2. Set up Supabase:"
echo "   - Create project at https://app.supabase.com"
echo "   - Run SQL migrations from services/api/src/db/sql/"
echo "   - Copy connection details to .env files"
echo ""
echo "3. Get API keys:"
echo "   - OpenAI: https://platform.openai.com/api-keys"
echo "   - Redis: https://upstash.com (or use local redis://localhost:6379)"
echo ""
echo "4. Start development servers:"
echo "   Terminal 1: cd services/api && pnpm dev"
echo "   Terminal 2: cd apps/web && pnpm dev"
echo ""
echo "5. Access services:"
echo "   - Web: http://localhost:3000"
echo "   - API: http://localhost:3001"
echo "   - MinIO Console: http://localhost:9001 (minioadmin/minioadmin)"
echo "   - n8n: http://localhost:5678 (admin/admin123)"
echo ""
echo "📚 Documentation:"
echo "   - Setup Guide: SETUP.md"
echo "   - Architecture: ARCHITECTURE.md"
echo "   - Status: IMPLEMENTATION_STATUS.md"
echo ""
echo "Happy coding! 🎉"
echo "============================================="

