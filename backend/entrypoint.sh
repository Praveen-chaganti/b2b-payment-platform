#!/bin/bash
# Entrypoint script for Docker container
# Initializes database before starting the app

set -e

echo "=========================================="
echo "B2B Payment Platform - Starting"
echo "=========================================="

echo ""
echo "Step 1: Initializing database..."
python init_db.py

if [ $? -eq 0 ]; then
    echo "✓ Database initialized successfully"
else
    echo "✗ Database initialization failed"
    exit 1
fi

echo ""
echo "Step 2: Starting FastAPI application..."
echo "=========================================="
echo ""

exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
