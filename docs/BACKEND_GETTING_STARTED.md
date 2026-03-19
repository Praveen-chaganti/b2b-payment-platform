"""
BACKEND GETTING STARTED GUIDE
Complete step-by-step instructions to start building
"""

# ============= QUICK START (5 MINUTES) =============

START_IN_5_MINUTES = """
QUICK START - GET BACKEND RUNNING IN 5 MINUTES

Prerequisites:
- Docker & Docker Compose installed
- Git installed

Steps:

1. Create project directory:
   mkdir b2b-payment-platform
   cd b2b-payment-platform

2. Create necessary files:
   - Copy all files from outputs to appropriate directories
   - See FILE STRUCTURE below for where each file goes

3. Run Docker Compose:
   docker-compose up -d

4. Create database tables:
   docker-compose exec backend alembic upgrade head

5. Test it:
   curl http://localhost:8000/health
   
   Expected response:
   {
     "status": "ok",
     "service": "B2B Payment Platform",
     "version": "1.0.0",
     "environment": "development"
   }

6. View API docs:
   Open browser: http://localhost:8000/docs

That's it! Backend is running. 🚀
"""

# ============= COMPLETE FILE STRUCTURE =============

FILE_STRUCTURE = """
b2b-payment-platform/
│
├── backend/
│   ├── app/
│   │   ├── __init__.py (empty file)
│   │   ├── config.py          ← app_config.py (COPY THIS)
│   │   ├── main.py            ← app_main.py (COPY THIS)
│   │   │
│   │   ├── db/
│   │   │   ├── __init__.py (empty file)
│   │   │   ├── models.py       ← app_db_models.py (COPY THIS)
│   │   │   ├── database.py     ← app_db_database.py (COPY THIS)
│   │   │   └── crud.py (create next - database operations)
│   │   │
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   ├── middleware.py (create next)
│   │   │   └── v1/
│   │   │       ├── __init__.py
│   │   │       ├── endpoints/
│   │   │       │   ├── __init__.py
│   │   │       │   ├── payments.py (create next)
│   │   │       │   ├── approvals.py (create next)
│   │   │       │   └── auth.py (create next)
│   │   │       └── router.py (create next - route aggregation)
│   │   │
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── payment_service.py (create next)
│   │   │   ├── approval_service.py (create next)
│   │   │   ├── compliance_service.py (create next)
│   │   │   └── fraud_service.py (create next)
│   │   │
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   ├── security.py (create next - JWT, encryption)
│   │   │   ├── dependencies.py (create next)
│   │   │   └── constants.py (create next)
│   │   │
│   │   └── schemas/
│   │       ├── __init__.py
│   │       ├── payment.py (create next)
│   │       ├── approval.py (create next)
│   │       └── common.py (create next)
│   │
│   ├── requirements.txt         ← Create this (from REQUIREMENTS_TXT)
│   ├── .env                    ← Create this (from ENV_EXAMPLE)
│   ├── docker-compose.yml      ← Create this (from DOCKER_COMPOSE)
│   ├── Dockerfile              ← Create this (from DOCKERFILE)
│   └── README.md
│
└── frontend/
    └── (React app - separate)

TOTAL: 18 files to create
COMPLETED: 5 files (config, main, models, database, setup guide)
REMAINING: 13 files (we'll create these next)
"""

# ============= STEP-BY-STEP INSTRUCTIONS =============

STEP_BY_STEP = """
STEP 1: Setup Project Structure
═══════════════════════════════

1. Create directory structure:
   mkdir -p b2b-payment-platform/backend/app/{db,api/v1/endpoints,services,core,schemas}
   cd b2b-payment-platform

2. Create empty __init__.py files:
   touch backend/app/__init__.py
   touch backend/app/db/__init__.py
   touch backend/app/api/__init__.py
   touch backend/app/api/v1/__init__.py
   touch backend/app/api/v1/endpoints/__init__.py
   touch backend/app/services/__init__.py
   touch backend/app/core/__init__.py
   touch backend/app/schemas/__init__.py


STEP 2: Copy Configuration Files
════════════════════════════════

Copy these files to your project:

1. app/config.py
   Source: app_config.py
   
2. app/main.py
   Source: app_main.py

3. app/db/models.py
   Source: app_db_models.py

4. app/db/database.py
   Source: app_db_database.py


STEP 3: Create Requirements & Docker Files
═══════════════════════════════════════════

1. backend/requirements.txt
   - Copy content from REQUIREMENTS_TXT section
   - Or run: pip freeze > requirements.txt (if already installed)

2. backend/.env
   - Copy from ENV_EXAMPLE
   - Edit with your settings

3. backend/docker-compose.yml
   - Copy from DOCKER_COMPOSE section

4. backend/Dockerfile
   - Copy from DOCKERFILE section


STEP 4: Start Services with Docker
═══════════════════════════════════

1. Build and start:
   docker-compose up -d

   Wait for all services to start (~ 30 seconds)

2. Check status:
   docker-compose ps
   
   All should show "healthy"

3. View logs:
   docker-compose logs backend
   
   Should show: "Application startup complete"


STEP 5: Test Basic Endpoints
═════════════════════════════

1. Health check:
   curl http://localhost:8000/health
   
   Response:
   {
     "status": "ok",
     "service": "B2B Payment Platform",
     "version": "1.0.0",
     "environment": "development"
   }

2. Readiness check:
   curl http://localhost:8000/ready
   
   Response:
   {
     "ready": true,
     "database": "connected",
     "timestamp": "2024-01-01T00:00:00Z"
   }

3. Root endpoint:
   curl http://localhost:8000/
   
   Response:
   {
     "service": "B2B Payment Platform",
     "version": "1.0.0",
     "documentation": "/docs",
     "status": "operational"
   }

4. Interactive API docs:
   Open: http://localhost:8000/docs
   
   You'll see Swagger UI with all endpoints


STEP 6: Create Next Files (Payment Endpoint)
══════════════════════════════════════════════

Next, we'll create:

1. app/core/security.py
   - JWT authentication
   - Password hashing
   - Token generation

2. app/core/dependencies.py
   - Dependency injection
   - Get current user

3. app/schemas/payment.py
   - Request/response models
   - Data validation

4. app/db/crud.py
   - Database operations
   - Create, read, update, delete

5. app/services/payment_service.py
   - Business logic
   - Payment processing

6. app/api/v1/endpoints/payments.py
   - HTTP endpoints
   - Route handlers

7. app/api/v1/router.py
   - Route aggregation
   - Include all routes

Then test with:
   curl -X POST http://localhost:8000/api/v1/payments
"""

# ============= DIRECTORY TREE COMMAND =============

TREE_COMMAND = """
# To see your project structure:

tree -L 3 backend/

# Expected output:
backend/
├── app/
│   ├── __init__.py
│   ├── config.py
│   ├── main.py
│   ├── api/
│   │   ├── __init__.py
│   │   └── v1/
│   │       ├── __init__.py
│   │       └── endpoints/
│   │           ├── __init__.py
│   │           └── auth.py
│   ├── core/
│   │   ├── __init__.py
│   │   └── security.py
│   ├── db/
│   │   ├── __init__.py
│   │   ├── database.py
│   │   ├── models.py
│   │   └── crud.py
│   ├── schemas/
│   │   ├── __init__.py
│   │   └── payment.py
│   └── services/
│       ├── __init__.py
│       └── payment_service.py
├── .env
├── docker-compose.yml
├── Dockerfile
└── requirements.txt
"""

# ============= COMMON ISSUES & FIXES =============

TROUBLESHOOTING = """
COMMON ISSUES & FIXES
═════════════════════

Issue: "Port 5432 already in use"
Fix: 
  sudo lsof -i :5432
  kill -9 <PID>
  # OR change port in docker-compose.yml

Issue: "Database connection refused"
Fix:
  # Wait 30 seconds for PostgreSQL to start
  docker-compose logs postgres
  # Check for "ready to accept connections"

Issue: "Module not found: app.config"
Fix:
  # Make sure you're in /backend directory
  cd backend/
  # Or add backend to PYTHONPATH
  export PYTHONPATH="${PYTHONPATH}:$(pwd)"

Issue: "Cannot connect to Docker daemon"
Fix:
  # Start Docker Desktop or Docker service
  sudo systemctl start docker
  # Give user permission
  sudo usermod -aG docker $USER

Issue: "alembic not found"
Fix:
  pip install alembic
  # Create migrations folder if needed
  alembic init migrations

Issue: ".env file not found"
Fix:
  # Copy example
  cp .env.example .env
  # Or create manually with required variables

Issue: "Redis connection refused"
Fix:
  docker-compose restart redis
  # Wait a few seconds
  redis-cli ping
  # Should return: PONG
"""

# ============= TESTING THE BACKEND =============

TESTING = """
TESTING YOUR BACKEND
════════════════════

1. Interactive API Testing (Best for beginners):
   Open: http://localhost:8000/docs
   - Click "Try it out" on any endpoint
   - Fill in parameters
   - Click "Execute"
   - See response immediately

2. Using curl (Command line):
   
   # Health check
   curl http://localhost:8000/health
   
   # Pretty print JSON
   curl http://localhost:8000/health | json_pp
   
   # With headers
   curl -H "Authorization: Bearer token" http://localhost:8000/

3. Using Postman (Desktop app):
   - Download from: https://www.postman.com/
   - Create new collection
   - Add endpoints
   - Save requests for later use

4. Using Python requests:
   
   import requests
   
   response = requests.get('http://localhost:8000/health')
   print(response.json())

5. Running pytest:
   
   # Install test dependencies
   pip install -r requirements-dev.txt
   
   # Run tests
   pytest
   
   # With coverage
   pytest --cov=app
"""

# ============= DEBUGGING =============

DEBUGGING = """
DEBUGGING THE BACKEND
═════════════════════

1. View logs:
   docker-compose logs backend -f
   # -f = follow (show new logs as they come)

2. View all container logs:
   docker-compose logs -f
   
3. Connect to container shell:
   docker-compose exec backend bash
   
4. Run Python in container:
   docker-compose exec backend python
   >>> from app.config import get_settings
   >>> settings = get_settings()
   >>> print(settings.DATABASE_URL)

5. Check database directly:
   docker-compose exec postgres psql -U payment_user -d payment_platform
   payment_platform=# SELECT * FROM tenants;

6. Add print statements:
   # In your code:
   print("Debug: user_id =", user_id)
   
   # Check logs:
   docker-compose logs backend | grep "Debug:"

7. Use Python debugger (pdb):
   # In your code:
   import pdb; pdb.set_trace()
   
   # Then interact:
   (Pdb) p variable_name
   (Pdb) l (list code)
   (Pdb) n (next line)
   (Pdb) c (continue)

8. IDE Debugging (VSCode):
   # Install extension: Python
   # Create .vscode/launch.json:
   {
     "version": "0.2.0",
     "configurations": [
       {
         "name": "Python: FastAPI",
         "type": "python",
         "request": "launch",
         "program": "${workspaceFolder}/backend/app/main.py",
         "console": "integratedTerminal"
       }
     ]
   }
"""

# ============= NEXT STEPS =============

NEXT_STEPS = """
NEXT STEPS AFTER SETUP
══════════════════════

You've created the foundation. Now build:

WEEK 1:
├─ Authentication (JWT, login)
├─ User management (create, list, update)
├─ Tenant management (CRUD)
└─ Basic database operations (CRUD for all models)

WEEK 2:
├─ Payment endpoints (create, list, get)
├─ Approval workflow (request, approve, reject)
├─ Compliance checks (AML, KYC, Sanctions)
└─ Payment routing logic

WEEK 3:
├─ Autonomous agent integration (Claude API)
├─ Fraud detection (Qdrant vector DB)
├─ Payment network integration (ACH, Wire, RTP)
└─ Settlement tracking

WEEK 4:
├─ Advanced features (recurring, bulk, international)
├─ Reporting & analytics
├─ Webhooks
└─ Production deployment

SPECIFIC FILES TO CREATE NEXT:
1. app/core/security.py - Authentication
2. app/schemas/payment.py - Data models
3. app/api/v1/endpoints/payments.py - API endpoints
4. app/services/payment_service.py - Business logic
5. app/api/v1/router.py - Route aggregation

Each one builds on the others!
"""

# ============= SUMMARY =============

print("""
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║  B2B PAYMENT PLATFORM - BACKEND GETTING STARTED           ║
║                                                           ║
║  ✓ Configuration system created                           ║
║  ✓ FastAPI app initialized                               ║
║  ✓ Database models defined                               ║
║  ✓ Database connection setup                             ║
║  ✓ Docker environment ready                              ║
║                                                           ║
║  NEXT: Follow the steps above to get your backend running ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝

FILES READY:
  1. app_config.py → app/config.py
  2. app_main.py → app/main.py
  3. app_db_models.py → app/db/models.py
  4. app_db_database.py → app/db/database.py
  5. BACKEND_SETUP_GUIDE.md (full reference)

QUICK START:
  1. Create folder structure
  2. Copy the 4 Python files
  3. Create requirements.txt, .env, docker-compose.yml, Dockerfile
  4. Run: docker-compose up -d
  5. Test: curl http://localhost:8000/health

WHAT'S INCLUDED:
  ✓ Multi-tenant database design
  ✓ User authentication framework
  ✓ Payment, Approval, Vendor, Compliance models
  ✓ FastAPI with async support
  ✓ PostgreSQL + Redis + Qdrant + Temporal
  ✓ Error handling
  ✓ Logging
  ✓ Health checks
  ✓ Docker setup

See files above for full details!
""")
