#!/bin/bash
set -e

echo "🔨 Building Next.js application..."
cd /var/www/qunvert
export NODE_OPTIONS="--max_old_space_size=4096"
npm run build

echo "🔄 Restarting PM2 process..."
pm2 restart qunvert

echo "✅ Build and restart completed successfully!"


