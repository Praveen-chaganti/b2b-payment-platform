# 🚀 B2B Payment Platform

Enterprise-grade B2B payment processing platform with multi-tenant architecture, role-based access control, and real-time payment orchestration.

## 📋 Quick Start (5 minutes)

```bash
# 1. Navigate to backend
cd backend

# 2. Start Docker services
docker-compose up -d

# 3. Wait for services to start
sleep 10

# 4. Test the API
curl http://localhost:8000/health

# 5. View API documentation
# Open: http://localhost:8000/docs
```

## 🏗️ Project Structure

```
b2b-payment-platform/
├── backend/                    # FastAPI application
│   ├── app/
│   │   ├── api/v1/            # API endpoints
│   │   ├── core/              # Security, RBAC
│   │   ├── db/                # Database models
│   │   ├── schemas/           # Pydantic validation
│   │   ├── services/          # Business logic
│   │   ├── config.py          # Configuration
│   │   └── main.py            # FastAPI app
│   ├── docker-compose.yml     # Docker services
│   ├── Dockerfile             # Container image
│   ├── requirements.txt       # Dependencies
│   └── .env.example           # Environment template
│
├── frontend/                  # React application
│   ├── src/components/        # React components
│   ├── src/hooks/             # Custom hooks
│   └── package.json           # npm dependencies
│
├── DEPLOYMENT.md              # Deployment guide
├── README.md                  # This file
└── deploy.sh                  # AWS deployment script
```

## 🎯 Features

### Backend ✅
- FastAPI (async web framework)
- PostgreSQL with automatic schema management
- Multi-tenant architecture
- JWT authentication
- Role-based access control (RBAC)
- Payment processing endpoints
- Fraud detection
- Docker containerization

### Frontend ✅
- React 18 with Vite
- TailwindCSS styling
- Payment Dashboard
- Payment Creation Form
- Approval Workflows
- Team Management
- Vendor Management
- Settings Pages

### Security ✅
- Multi-tenant data isolation
- JWT authentication (HS256)
- Password hashing (bcrypt)
- RBAC with permission enforcement
- Input validation (Pydantic)
- Error handling & logging
- Audit trail

## 📊 Core Endpoints

```
POST   /api/v1/auth/login              Login
POST   /api/v1/auth/register           Register
POST   /api/v1/payments                Create payment
GET    /api/v1/payments                List payments
GET    /api/v1/payments/{id}           Get payment
DELETE /api/v1/payments/{id}           Cancel payment
GET    /api/v1/approvals               List approvals
POST   /api/v1/approvals/{id}/approve  Approve payment
POST   /api/v1/approvals/{id}/reject   Reject payment
```

## 🚀 Deployment

### Local Development

See [DEPLOYMENT.md - Local Development](DEPLOYMENT.md#local-development)

### AWS Production

```bash
# 1. Initialize deployment configuration
./deploy-init.sh

# 2. Run deployment script
./deploy.sh

# 3. Monitor deployment
aws logs tail /ecs/payment-backend --follow
```

See [DEPLOYMENT.md - AWS Deployment](DEPLOYMENT.md#aws-production-deployment) for detailed instructions.

## 🗄️ Database

Database schema is **automatically created** on application startup:
- SQLAlchemy ORM models define schema
- `Base.metadata.create_all()` creates tables
- Missing columns are added automatically
- No manual migrations needed

To connect to the database:
```bash
# Local
docker-compose exec postgres psql -U postgres -d payment_db

# AWS RDS
psql -h $RDS_ENDPOINT -U admin -d postgres
```

## 📚 Documentation

- **[DEPLOYMENT.md](DEPLOYMENT.md)** - Complete deployment guide
- **API Docs** - Available at `/docs` endpoint when running
- **[Security & Architecture](DEPLOYMENT.md#production-checklist)** - Production checklist

## 🔧 Prerequisites

- Docker & Docker Compose
- Python 3.11+ (optional)
- AWS Account (for production deployment)

## ⚙️ Configuration

### Local Development (.env)

```env
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/payment_db
JWT_SECRET_KEY=your-secret-key-change-in-production
ENVIRONMENT=development
DEBUG=True
```

### Production (AWS)

Set environment variables in ECS Task Definition:
- `DATABASE_URL` - RDS connection string
- `JWT_SECRET_KEY` - Secure 32+ character key
- `ENVIRONMENT` - Set to "production"
- `DEBUG` - Set to "false"

## 🐛 Troubleshooting

### Backend won't start
```bash
# Check logs
docker-compose logs backend

# Common: port already in use
lsof -ti:8000 | xargs kill -9

# Restart
docker-compose restart backend
```

### Database connection error
```bash
# Test connection
PGPASSWORD=postgres psql -h localhost -U postgres -d payment_db -c "SELECT 1;"

# Check logs
docker-compose logs postgres

# Restart
docker-compose restart postgres
```

See [DEPLOYMENT.md - Troubleshooting](DEPLOYMENT.md#troubleshooting) for more help.

## 📖 System Requirements

- **OS**: Linux, macOS, Windows (WSL2)
- **CPU**: 2+ cores
- **RAM**: 4GB minimum (8GB recommended for production)
- **Disk**: 10GB free space
- **Docker**: 20.10+

## 💡 Environment Variables

| Variable | Description | Required | Example |
|----------|-------------|----------|---------|
| `DATABASE_URL` | PostgreSQL connection string | Yes | `postgresql://user:pass@host:5432/db` |
| `JWT_SECRET_KEY` | JWT signing key (min 32 chars) | Yes | `your-super-secret-key-min-32-chars` |
| `ENVIRONMENT` | Environment name | No | `development` or `production` |
| `DEBUG` | Enable debug mode | No | `True` or `False` |
| `LOG_LEVEL` | Logging level | No | `INFO`, `DEBUG`, `WARNING` |

## 🔐 Security Notes

- Change `JWT_SECRET_KEY` in production immediately
- Set `DEBUG=False` in production
- Use environment variables for all secrets
- Enable HTTPS on ALB in production
- Restrict CORS origins to your domain
- Regular database backups

## 🤝 Support

For issues:
1. Check [DEPLOYMENT.md](DEPLOYMENT.md)
2. Review logs: `docker-compose logs -f`
3. Check API docs: `/docs` endpoint
4. Review application errors

## 📄 License

Copyright 2024. All rights reserved.

---

**Ready to deploy? Start here:** [DEPLOYMENT.md](DEPLOYMENT.md)
