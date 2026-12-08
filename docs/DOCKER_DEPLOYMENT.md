# Docker & Docker Compose Deployment Guide

Each component of the Smart Campus Management System runs in its own hardened Alpine Node.js container (`node:22-alpine`) as non-root `USER node`, with dedicated `.dockerignore` exclusions so `.env`, secrets, coverage reports, and test suites are never baked into images.

---

## 1. Container & Network Inventory (`docker-compose.yml`)

| Compose Service | Build Context | Container Port | Host Port Exposed | Healthcheck Endpoint |
|---|---|---|---|---|
| `auth-service` | `./services/auth-service` | `5001` | Internal (`campus_net`) | `http://localhost:5001/readyz` |
| `student-service` | `./services/student-service` | `5002` | Internal (`campus_net`) | `http://localhost:5002/readyz` |
| `faculty-service` | `./services/faculty-service` | `5003` | Internal (`campus_net`) | `http://localhost:5003/readyz` |
| `course-service` | `./services/course-service` | `5004` | Internal (`campus_net`) | `http://localhost:5004/readyz` |
| `attendance-service` | `./services/attendance-service` | `5005` | Internal (`campus_net`) | `http://localhost:5005/readyz` |
| `announcement-service` | `./services/announcement-service` | `5006` | Internal (`campus_net`) | `http://localhost:5006/readyz` |
| `dashboard-service` | `./services/dashboard-service` | `5007` | Internal (`campus_net`) | `http://localhost:5007/readyz` |
| `api-gateway` | `./api-gateway` | `5000` | `5000:5000` | `http://localhost:5000/readyz` |
| `frontend` | `./frontend` | `5173` | `5173:5173` | `http://localhost:5173/` |

Only `api-gateway` (`5000`) and `frontend` (`5173`) publish ports to the host. All 7 domain microservices communicate exclusively over the private bridge network `campus_net`.

---

## 2. Environment Setup

Create `.env` from the repository root template before starting Compose:

```powershell
Copy-Item .env.example .env
```

Required variables validated by `docker-compose.yml` interpolation (`:?` fail-fast checks):
- `JWT_SECRET` (minimum 32 chars, >=16 unique chars, non-placeholder)
- `INTERNAL_SERVICE_SECRET` (different from `JWT_SECRET`, minimum 32 chars)
- `AUTH_MONGODB_URI`
- `STUDENT_MONGODB_URI`
- `FACULTY_MONGODB_URI`
- `COURSE_MONGODB_URI`
- `ATTENDANCE_MONGODB_URI`
- `ANNOUNCEMENT_MONGODB_URI`
- `DASHBOARD_MONGODB_URI`

---

## 3. Running & Verifying the Stack

```powershell
# Validate Compose syntax & variable interpolation
docker-compose config --quiet

# Build all 9 images and start containers
docker-compose up --build -d

# Check container states and healthchecks
docker-compose ps

# Verify API Gateway & downstream microservice readiness
Invoke-RestMethod http://localhost:5000/readyz
Invoke-RestMethod http://localhost:5000/api/health/services
```

---

## 4. Independent Image Builds

Each service uses `npm ci --omit=dev` against its own `package-lock.json` and can be built independently:

```powershell
docker build -t smart-campus-auth-service:v1 ./services/auth-service
docker build -t smart-campus-student-service:v1 ./services/student-service
docker build -t smart-campus-faculty-service:v1 ./services/faculty-service
docker build -t smart-campus-course-service:v1 ./services/course-service
docker build -t smart-campus-attendance-service:v1 ./services/attendance-service
docker build -t smart-campus-announcement-service:v1 ./services/announcement-service
docker build -t smart-campus-dashboard-service:v1 ./services/dashboard-service
docker build -t smart-campus-api-gateway:v1 ./api-gateway
docker build --build-arg VITE_API_URL=/api --build-arg VITE_BACKEND_URL=/api -t smart-campus-frontend:v1 ./frontend
```

---

## 5. Teardown

```powershell
docker-compose down
```
