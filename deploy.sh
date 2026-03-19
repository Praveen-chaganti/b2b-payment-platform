#!/bin/bash

# B2B Payment Platform - AWS Deployment Script
# Automates the full deployment process: Docker build, ECR push, ECS update, frontend upload
# Usage: ./deploy.sh
# Configuration: deploy-config.env

set -e

# ============ COLOR CODES ============
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ============ HELPER FUNCTIONS ============

print_header() {
    echo -e "\n${BLUE}════════════════════════════════════════${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}════════════════════════════════════════${NC}\n"
}

print_step() {
    echo -e "${YELLOW}▶ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

check_command() {
    if ! command -v "$1" &> /dev/null; then
        print_error "$1 is required but not installed"
        exit 1
    fi
}

# ============ START DEPLOYMENT ============

print_header "B2B Payment Platform - AWS Deployment"

# ============ STEP 0: CHECK PREREQUISITES ============

print_step "Checking prerequisites..."
check_command "aws"
check_command "docker"
print_success "All prerequisites found"

# ============ STEP 1: LOAD CONFIGURATION ============

if [ ! -f "deploy-config.env" ]; then
    print_error "deploy-config.env not found. Please run './deploy.sh --init' first"
    exit 1
fi

source deploy-config.env

print_step "Configuration loaded:"
echo "  AWS Account ID: $AWS_ACCOUNT_ID"
echo "  AWS Region: $AWS_REGION"
echo "  RDS Endpoint: $RDS_ENDPOINT"
echo "  ALB DNS: $ALB_DNS"

# ============ STEP 2: BUILD AND PUSH DOCKER IMAGE ============

print_header "Step 1: Build and Push Docker Image"

cd backend || exit 1

print_step "Building Docker image..."
docker build --platform linux/amd64 -t b2b-payment-backend:latest . || {
    print_error "Docker build failed"
    exit 1
}
print_success "Docker image built"

print_step "Tagging for ECR..."
docker tag b2b-payment-backend:latest \
    "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest"

print_step "Logging into ECR..."
aws ecr get-login-password --region "${AWS_REGION}" | \
    docker login --username AWS --password-stdin \
    "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com" || {
    print_error "ECR login failed"
    exit 1
}

print_step "Pushing to ECR..."
docker push "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest" || {
    print_error "Docker push failed"
    exit 1
}
print_success "Docker image pushed to ECR"

cd .. || exit 1

# ============ STEP 3: BUILD AND UPLOAD FRONTEND ============

print_header "Step 2: Build and Upload Frontend"

cd frontend || exit 1

print_step "Installing dependencies..."
npm install --legacy-peer-deps > /dev/null 2>&1 || {
    print_error "npm install failed"
    exit 1
}

print_step "Building production bundle..."
npm run build > /dev/null 2>&1 || {
    print_error "npm build failed"
    exit 1
}

print_step "Uploading to S3..."
aws s3 sync dist/ "s3://${S3_BUCKET}/" --delete --region "${AWS_REGION}" || {
    print_error "S3 upload failed"
    exit 1
}
print_success "Frontend uploaded to S3"

cd .. || exit 1

# ============ STEP 4: UPDATE ECS TASK DEFINITION ============

print_header "Step 3: Register ECS Task Definition"

EXECUTION_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/ecsTaskExecutionRole"
TASK_ROLE_ARN="arn:aws:iam::${AWS_ACCOUNT_ID}:role/ecsTaskRole"

cat > ecs-task-definition.json << EOF
{
  "family": "b2b-payment-backend",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "${EXECUTION_ROLE_ARN}",
  "taskRoleArn": "${TASK_ROLE_ARN}",
  "containerDefinitions": [
    {
      "name": "backend",
      "image": "${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/b2b-payment-backend:latest",
      "portMappings": [
        {
          "containerPort": 8000,
          "hostPort": 8000,
          "protocol": "tcp"
        }
      ],
      "environment": [
        {
          "name": "DATABASE_URL",
          "value": "postgresql://${RDS_USER}:${RDS_PASSWORD}@${RDS_ENDPOINT}:5432/postgres"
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
EOF

print_step "Registering task definition..."
aws ecs register-task-definition \
    --cli-input-json file://ecs-task-definition.json \
    --region "${AWS_REGION}" > /dev/null || {
    print_error "Task definition registration failed"
    exit 1
}
print_success "Task definition registered"

# ============ STEP 5: UPDATE ECS SERVICE ============

print_header "Step 4: Update ECS Service"

CLUSTER_NAME="payment-platform-cluster"
SERVICE_NAME="payment-backend-service"

print_step "Updating ECS service..."
aws ecs update-service \
    --cluster "${CLUSTER_NAME}" \
    --service "${SERVICE_NAME}" \
    --task-definition b2b-payment-backend \
    --force-new-deployment \
    --region "${AWS_REGION}" > /dev/null || {
    print_error "Service update failed"
    exit 1
}
print_success "ECS service updated"

# ============ STEP 6: WAIT FOR DEPLOYMENT ============

print_header "Step 5: Waiting for Deployment"

print_step "Waiting for service to stabilize (this may take 2-3 minutes)..."
aws ecs wait services-stable \
    --cluster "${CLUSTER_NAME}" \
    --services "${SERVICE_NAME}" \
    --region "${AWS_REGION}" || {
    print_error "Service failed to stabilize. Check CloudWatch logs."
    exit 1
}
print_success "Service is now stable"

# ============ STEP 7: HEALTH CHECK ============

print_header "Step 6: Health Check"

print_step "Testing backend health endpoint..."
MAX_ATTEMPTS=15
ATTEMPT=0

while [ $ATTEMPT -lt $MAX_ATTEMPTS ]; do
    RESPONSE=$(curl -s -o /dev/null -w "%{http_code}" "http://${ALB_DNS}/health" 2>/dev/null || echo "000")

    if [ "$RESPONSE" = "200" ]; then
        print_success "Backend is responding (HTTP 200)"
        break
    fi

    ATTEMPT=$((ATTEMPT + 1))
    if [ $ATTEMPT -lt $MAX_ATTEMPTS ]; then
        echo "  Attempt $ATTEMPT/$MAX_ATTEMPTS: Status $RESPONSE, retrying in 5 seconds..."
        sleep 5
    fi
done

if [ $ATTEMPT -eq $MAX_ATTEMPTS ]; then
    print_error "Backend health check failed after $MAX_ATTEMPTS attempts"
    echo "  Troubleshooting:"
    echo "  1. Check ECS logs: aws logs tail /ecs/payment-backend --follow"
    echo "  2. Verify ALB DNS: $ALB_DNS"
    echo "  3. Check security groups allow port 80 and 8000"
else
    print_success "Health check passed"
fi

# ============ DEPLOYMENT SUMMARY ============

print_header "Deployment Complete!"

echo -e "${YELLOW}Deployed URLs:${NC}"
echo "  API:      http://${ALB_DNS}/api/v1"
echo "  Frontend: https://<your-cloudfront-domain>"
echo ""

echo -e "${YELLOW}Next Steps:${NC}"
echo "  1. Update frontend .env.production with API URL"
echo "  2. Test API endpoints: curl http://${ALB_DNS}/health"
echo "  3. Monitor logs: aws logs tail /ecs/payment-backend --follow"
echo ""

echo -e "${YELLOW}Useful Commands:${NC}"
echo "  Check service: aws ecs describe-services --cluster $CLUSTER_NAME --services $SERVICE_NAME --region $AWS_REGION"
echo "  View logs: aws logs tail /ecs/payment-backend --follow"
echo "  Rollback: aws ecs update-service --cluster $CLUSTER_NAME --service $SERVICE_NAME --task-definition b2b-payment-backend --force-new-deployment --region $AWS_REGION"
echo ""

print_success "Deployment script completed successfully!"
