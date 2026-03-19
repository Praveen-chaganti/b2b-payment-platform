# 🚀 B2B Payment Platform - Deployment Guide

This guide covers local development setup and AWS production deployment.

## Table of Contents
- [Local Development](#local-development)
- [AWS Production Deployment](#aws-production-deployment)
- [Database Management](#database-management)
- [Troubleshooting](#troubleshooting)

---

## Local Development

### Prerequisites
- Docker & Docker Compose
- Python 3.11+ (optional, for running migrations manually)
- PostgreSQL client tools (optional, for testing DB connection)

### Quick Start (5 minutes)

```bash
# 1. Navigate to backend
cd backend

# 2. Copy environment template
cp .env.example .env

# 3. Start Docker services
docker-compose up -d

# 4. Wait for services to start
sleep 10

# 5. Check services status
docker-compose ps

# 6. Test the API
curl http://localhost:8000/health

# 7. View API documentation
# Open: http://localhost:8000/docs
```

### Environment Setup

Edit `backend/.env`:
```env
# Database
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/payment_db

# JWT
JWT_SECRET_KEY=your-secret-key-change-in-production
JWT_ALGORITHM=HS256

# Application
ENVIRONMENT=development
DEBUG=True
```

### Database Schema

Database tables are **automatically created** on application startup via SQLAlchemy ORM:
- When the FastAPI app starts, `Base.metadata.create_all()` runs
- All tables are created from Python models in `app/db/models.py`
- Missing columns are added via `add_missing_columns()` function
- **No manual migration scripts needed**

### Stopping Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (WARNING: deletes database data)
docker-compose down -v
```

---

## AWS Production Deployment

### Prerequisites
- AWS Account with appropriate permissions
- AWS CLI v2 installed and configured
- Docker installed locally
- `curl` or similar tools for testing

### Architecture Overview

```
User → CloudFront → ALB → ECS Fargate Tasks → RDS PostgreSQL
                         ↓
                    CloudWatch Logs
```

### Deployment Script

Use the provided `deploy.sh` script for automated deployment:

```bash
# Make script executable
chmod +x deploy.sh

# Run deployment
./deploy.sh
```

The script will:
1. ✅ Verify AWS CLI, Docker, and prerequisites
2. ✅ Build and push Docker image to ECR
3. ✅ Build and upload frontend to S3
4. ✅ Create/update ECS task definition
5. ✅ Create/update ECS service
6. ✅ Verify deployment with health checks

### Manual Deployment Steps

If you prefer manual deployment:

#### Step 1: Prepare AWS Resources

```bash
# Set variables
export AWS_ACCOUNT_ID="123456789012"
export AWS_REGION="us-east-1"
export RDS_ENDPOINT="payment-db.c12345.us-east-1.rds.amazonaws.com"
export RDS_USER="admin"
export RDS_PASSWORD="YourSecurePassword"
export ALB_DNS="payment-alb-123456.us-east-1.elb.amazonaws.com"
```

#### Step 2: Create ECS Execution Roles

```bash
# Create task execution role
aws iam create-role \
  --role-name ecsTaskExecutionRole \
  --assume-role-policy-document file://trust-policy.json

aws iam attach-role-policy \
  --role-name ecsTaskExecutionRole \
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy

# Create task role
aws iam create-role \
  --role-name ecsTaskRole \
  --assume-role-policy-document file://trust-policy.json
```

#### Step 3: Build and Push Docker Image

```bash
cd backend

# Build image
docker build -t b2b-payment-backend:latest .

# Tag for ECR
docker tag b2b-payment-backend:latest \
  ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest

# Login to ECR
aws ecr get-login-password --region ${AWS_REGION} | \
  docker login --username AWS --password-stdin \
  ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com

# Push to ECR
docker push ${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest

cd ..
```

#### Step 4: Build and Upload Frontend

```bash
cd frontend

# Install dependencies
npm install

# Build production bundle
npm run build

# Upload to S3
aws s3 sync dist/ s3://b2b-payment-frontend/ --delete --region ${AWS_REGION}

cd ..
```

#### Step 5: Create ECS Task Definition

Create `ecs-task-definition.json`:
```json
{
  "family": "b2b-payment-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::${AWS_ACCOUNT_ID}:role/ecsTaskExecutionRole",
  "taskRoleArn": "arn:aws:iam::${AWS_ACCOUNT_ID}:role/ecsTaskRole",
  "containerDefinitions": [
    {
      "name": "backend",
      "image": "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest",
      "portMappings": [{
        "containerPort": 8000,
        "hostPort": 8000,
        "protocol": "tcp"
      }],
      "environment": [
        {
          "name": "DATABASE_URL",
          "value": "postgresql://${RDS_USER}:${RDS_PASSWORD}@${RDS_ENDPOINT}:5432/payment_db"
        },
        {
          "name": "ENVIRONMENT",
          "value": "production"
        },
        {
          "name": "DEBUG",
          "value": "false"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/payment-backend",
          "awslogs-region": "${AWS_REGION}",
          "awslogs-stream-prefix": "ecs"
        }
      },
      "essential": true
    }
  ]
}
```

Register the task definition:
```bash
aws ecs register-task-definition \
  --cli-input-json file://ecs-task-definition.json \
  --region ${AWS_REGION}
```

#### Step 6: Create ECS Service

```bash
aws ecs create-service \
  --cluster payment-platform-cluster \
  --service-name payment-backend-service \
  --task-definition b2b-payment-backend \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-xxx,subnet-yyy],securityGroups=[sg-xxx],assignPublicIp=ENABLED}" \
  --load-balancers "targetGroupArn=arn:aws:elasticloadbalancing:...,containerName=backend,containerPort=8000" \
  --region ${AWS_REGION}
```

#### Step 7: Verify Deployment

```bash
# Check ECS service status
aws ecs describe-services \
  --cluster payment-platform-cluster \
  --services payment-backend-service \
  --region ${AWS_REGION}

# Test health endpoint
curl http://${ALB_DNS}/health

# View logs
aws logs tail /ecs/payment-backend --follow
```

---

## Database Management

### Automatic Schema Creation

When the FastAPI application starts:
1. **Tables are created** from SQLAlchemy ORM models
2. **Missing columns are added** automatically
3. **No manual migrations needed** - all handled by the app

### Viewing Database Tables

```bash
# Connect to local database
docker-compose exec postgres psql -U postgres -d payment_db

# Or connect to RDS
psql -h ${RDS_ENDPOINT} -U ${RDS_USER} -d payment_db

# List tables
\dt

# Describe a table
\d users

# Exit
\q
```

### Backup and Restore (AWS RDS)

```bash
# Create backup
aws rds create-db-snapshot \
  --db-instance-identifier payment-demo-db \
  --db-snapshot-identifier payment-demo-backup-$(date +%Y%m%d)

# List backups
aws rds describe-db-snapshots --db-instance-identifier payment-demo-db

# Restore from backup
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier payment-demo-db-restored \
  --db-snapshot-identifier payment-demo-backup-20240303
```

---

## Monitoring and Logs

### Local Development

```bash
# View all service logs
docker-compose logs -f

# View only backend logs
docker-compose logs -f backend

# View only database logs
docker-compose logs -f postgres
```

### AWS Production

```bash
# View ECS task logs
aws logs tail /ecs/payment-backend --follow

# Get specific time range
aws logs tail /ecs/payment-backend \
  --follow \
  --since 1h

# Search for errors
aws logs filter-log-events \
  --log-group-name /ecs/payment-backend \
  --filter-pattern "ERROR"
```

---

## Environment Configuration

### Production Environment Variables

```env
# Database
DATABASE_URL=postgresql://admin:password@payment-db.xxx.rds.amazonaws.com:5432/payment_db
DATABASE_POOL_SIZE=20
DATABASE_POOL_TIMEOUT=30

# Security
JWT_SECRET_KEY=your-production-secret-key-min-32-chars
JWT_ALGORITHM=HS256

# Application
ENVIRONMENT=production
DEBUG=False
LOG_LEVEL=INFO

# CORS
CORS_ORIGINS=["https://yourdomain.com"]
```

---

## Troubleshooting

### Backend Won't Start

```bash
# Check logs
docker-compose logs backend

# Common issues:
# 1. Port already in use
lsof -ti:8000 | xargs kill -9

# 2. Database not ready
docker-compose logs postgres
# Wait 30 seconds and restart

# 3. Invalid DATABASE_URL
# Check .env file format
cat backend/.env
```

### Database Connection Error

```bash
# Test PostgreSQL connection
PGPASSWORD=postgres psql -h localhost -U postgres -d payment_db -c "SELECT 1;"

# Check Docker network
docker network inspect b2b-payment-platform_default

# Restart database
docker-compose restart postgres
docker-compose logs postgres
```

### ECS Task Won't Start (AWS)

```bash
# Check task status
aws ecs describe-tasks \
  --cluster payment-platform-cluster \
  --tasks arn:aws:ecs:... \
  --region us-east-1

# View CloudWatch logs
aws logs tail /ecs/payment-backend --follow

# Check security group allows traffic
aws ec2 describe-security-groups --group-ids sg-xxx

# Verify RDS security group allows port 5432 from ECS security group
```

### Health Check Failing

```bash
# Test health endpoint directly
curl -v http://localhost:8000/health

# Check readiness endpoint (includes DB check)
curl -v http://localhost:8000/ready

# View application logs
docker-compose logs -f backend
```

---

## Production Checklist

Before deploying to production:

- [ ] Update `JWT_SECRET_KEY` in environment variables
- [ ] Set `DEBUG=False` in production
- [ ] Configure `CORS_ORIGINS` to your domain
- [ ] Set up RDS automated backups
- [ ] Enable CloudWatch alarms for ECS and RDS
- [ ] Configure SSL/TLS on ALB
- [ ] Set up VPC and security groups correctly
- [ ] Test database backup/restore process
- [ ] Run load tests
- [ ] Set up monitoring and alerting
- [ ] Document any custom configurations

---

## Quick Reference Commands

```bash
# Local Development
cd backend && docker-compose up -d      # Start services
docker-compose logs -f backend          # View logs
docker-compose down                     # Stop services
docker-compose down -v                  # Stop and delete data

# AWS Deployment
./deploy.sh                             # Automated deployment
aws ecs describe-services ...          # Check service status
aws logs tail /ecs/payment-backend -f  # View production logs

# Database
docker-compose exec postgres psql ...  # Connect to local DB
psql -h $RDS_ENDPOINT -U admin ...    # Connect to AWS RDS
```

---

**For more details, see README.md and check API documentation at `/docs` endpoint.**
