#!/bin/bash

# B2B Payment Platform - Deployment Configuration Initialization
# This script helps you create the deploy-config.env file needed for AWS deployment
# Usage: ./deploy-init.sh

set -e

# ============ COLOR CODES ============
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_header() {
    echo -e "\n${BLUE}════════════════════════════════════════${NC}"
    echo -e "${BLUE}$1${NC}"
    echo -e "${BLUE}════════════════════════════════════════${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# ============ START ============

print_header "B2B Payment Platform - Deployment Configuration"

# ============ CHECK PREREQUISITES ============

echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v aws &> /dev/null; then
    echo -e "${RED}✗ AWS CLI is required but not installed${NC}"
    echo "  Install from: https://aws.amazon.com/cli/"
    exit 1
fi

if ! command -v docker &> /dev/null; then
    echo -e "${RED}✗ Docker is required but not installed${NC}"
    echo "  Install from: https://www.docker.com/products/docker-desktop"
    exit 1
fi

print_success "AWS CLI and Docker are installed"
echo ""

# ============ GATHER CONFIGURATION ============

echo -e "${YELLOW}Please provide your AWS configuration details:${NC}"
echo ""

# AWS Account ID
read -p "AWS Account ID (12 digits, e.g., 123456789012): " AWS_ACCOUNT_ID
while [[ ! $AWS_ACCOUNT_ID =~ ^[0-9]{12}$ ]]; do
    echo -e "${RED}Invalid AWS Account ID format${NC}"
    read -p "AWS Account ID (12 digits): " AWS_ACCOUNT_ID
done

# AWS Region
read -p "AWS Region (default: us-east-1): " AWS_REGION
AWS_REGION=${AWS_REGION:-us-east-1}

# RDS Endpoint
read -p "RDS Database Endpoint (e.g., payment-db.c12345.us-east-1.rds.amazonaws.com): " RDS_ENDPOINT
while [[ -z "$RDS_ENDPOINT" ]]; then
    echo -e "${RED}RDS endpoint is required${NC}"
    read -p "RDS Database Endpoint: " RDS_ENDPOINT
done

# RDS Username
read -p "RDS Master Username (default: admin): " RDS_USER
RDS_USER=${RDS_USER:-admin}

# RDS Password
read -sp "RDS Master Password: " RDS_PASSWORD
echo ""
while [[ -z "$RDS_PASSWORD" ]]; then
    echo -e "${RED}RDS password is required${NC}"
    read -sp "RDS Master Password: " RDS_PASSWORD
    echo ""
done

# ALB DNS
read -p "ALB DNS Name (e.g., payment-alb-123456.us-east-1.elb.amazonaws.com): " ALB_DNS
while [[ -z "$ALB_DNS" ]]; then
    echo -e "${RED}ALB DNS is required${NC}"
    read -p "ALB DNS Name: " ALB_DNS
done

# S3 Bucket
read -p "S3 Bucket for Frontend (default: b2b-payment-frontend): " S3_BUCKET
S3_BUCKET=${S3_BUCKET:-b2b-payment-frontend}

# ============ VERIFY CONFIGURATION ============

echo ""
echo -e "${YELLOW}Configuration Summary:${NC}"
echo "  AWS Account ID: $AWS_ACCOUNT_ID"
echo "  AWS Region: $AWS_REGION"
echo "  RDS Endpoint: $RDS_ENDPOINT"
echo "  RDS Username: $RDS_USER"
echo "  ALB DNS: $ALB_DNS"
echo "  S3 Bucket: $S3_BUCKET"
echo ""

read -p "Is this configuration correct? (yes/no): " CONFIRM
if [[ ! "$CONFIRM" =~ ^[Yy][Ee][Ss]$ ]]; then
    echo -e "${YELLOW}Configuration cancelled${NC}"
    exit 1
fi

# ============ SAVE CONFIGURATION ============

print_info "Saving configuration to deploy-config.env..."

cat > deploy-config.env << EOF
# B2B Payment Platform - AWS Deployment Configuration
# Generated: $(date)

# AWS
AWS_ACCOUNT_ID=$AWS_ACCOUNT_ID
AWS_REGION=$AWS_REGION

# RDS Database
RDS_ENDPOINT=$RDS_ENDPOINT
RDS_USER=$RDS_USER
RDS_PASSWORD=$RDS_PASSWORD
RDS_DATABASE=postgres
RDS_PORT=5432

# Load Balancer
ALB_DNS=$ALB_DNS

# S3 Frontend
S3_BUCKET=$S3_BUCKET
EOF

print_success "Configuration saved to deploy-config.env"
echo ""

# ============ NEXT STEPS ============

print_header "Next Steps"

echo -e "${YELLOW}1. Verify AWS IAM Roles exist:${NC}"
echo "   - ecsTaskExecutionRole"
echo "   - ecsTaskRole"
echo ""
echo "   If not created, run:"
echo "   aws iam create-role --role-name ecsTaskExecutionRole ..."
echo ""

echo -e "${YELLOW}2. Verify ECS Resources exist:${NC}"
echo "   - ECS Cluster: payment-platform-cluster"
echo "   - ECS Service: payment-backend-service"
echo "   - Target Group: payment-backend-tg"
echo ""

echo -e "${YELLOW}3. Start Deployment:${NC}"
echo "   ./deploy.sh"
echo ""

echo -e "${YELLOW}4. Monitor Deployment:${NC}"
echo "   aws logs tail /ecs/payment-backend --follow"
echo ""

print_success "Configuration initialization complete!"
