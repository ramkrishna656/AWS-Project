# Smart Campus Management System — Microservices Architecture

A production-hardened **Smart Campus Management System** built on **seven independently deployable Node.js/Express microservices**, an **API Gateway**, a **React 19 / TanStack Start** frontend, **MongoDB Atlas** (database-per-service), **Docker / Docker Compose**, and **AWS ECS Fargate + ECR + ALB + Secrets Manager + CloudWatch**.

---

## Architecture Overview

```mermaid
flowchart TB
  Browser["React / TanStack Start Frontend (:5173)"]
  ALB["AWS Application Load Balancer (Production Entry)"]
  Gateway["API Gateway (:5000)\nCORS · Rate Limiting · JWT Gate · Header Sanitization"]

  Auth["Auth & Accounts Service (:5001)"]
  Student["Student Service (:5002)"]
  Faculty["Faculty Service (:5003)"]
  Course["Course Service (:5004)"]
  Attendance["Attendance Service (:5005)"]
  Announcement["Announcement Service (:5006)"]
  Dashboard["Dashboard Service (:5007)"]

  DB1[("smart_campus_auth")]
  DB2[("smart_campus_students")]
  DB3[("smart_campus_faculty")]
  DB4[("smart_campus_courses")]
  DB5[("smart_campus_attendance")]
  DB6[("smart_campus_announcements")]
  DB7[("smart_campus_dashboard")]

  Browser --> ALB --> Gateway
  Gateway -->|/api/auth/* & /api/accounts/*| Auth
  Gateway -->|/api/students/*| Student
  Gateway -->|/api/faculty/*| Faculty
  Gateway -->|/api/courses/*| Course
  Gateway -->|/api/attendance/*| Attendance
  Gateway -->|/api/announcements/*| Announcement
  Gateway -->|/api/dashboard/*| Dashboard

  Auth --- DB1
  Student --- DB2
  Faculty --- DB3
  Course --- DB4
  Attendance --- DB5
  Announcement --- DB6
  Dashboard --- DB7
```

---

## Services Inventory

| Service | Directory | Port | Database Owned | Primary Responsibilities |
|---|---|---|---|---|
| **API Gateway** | [api-gateway/](file:///api-gateway/) | `5000` | Stateless | Routing (`/api/*`), JWT gate (`HS256`), CORS, rate limiting, header sanitization, `/readyz` & `/api/health/services` |
| **Auth Service** | [services/auth-service/](file:///services/auth-service/) | `5001` | `smart_campus_auth` | Registration/first-admin setup, login, JWT signing/verification, bcrypt password hashing, RBAC, accounts & user profile |
| **Student Service** | [services/student-service/](file:///services/student-service/) | `5002` | `smart_campus_students` | Student CRUD, search/filter/pagination, student self-profile, cascade unlink outbox events |
| **Faculty Service** | [services/faculty-service/](file:///services/faculty-service/) | `5003` | `smart_campus_faculty` | Faculty CRUD, listing/search, profile, faculty course assignments, cascade unlink outbox events |
| **Course Service** | [services/course-service/](file:///services/course-service/) | `5004` | `smart_campus_courses` | Course CRUD, faculty assignment, enrollment management, attendance cleanup outbox events |
| **Attendance Service** | [services/attendance-service/](file:///services/attendance-service/) | `5005` | `smart_campus_attendance` | Attendance marking, duplicate prevention (`409`), student scoping, percentage & course reports |
| **Announcement Service** | [services/announcement-service/](file:///services/announcement-service/) | `5006` | `smart_campus_announcements` | Announcement CRUD, publishing, visibility controls (`all`, `students`, `faculty`, `admin`) |
| **Dashboard Service** | [services/dashboard-service/](file:///services/dashboard-service/) | `5007` | `smart_campus_dashboard` | Aggregates cross-service metrics via internal APIs with TTL caching and `DashboardSnapshot` fallback |
| **Frontend** | [frontend/](file:///frontend/) | `5173` | N/A | React 19 + TanStack Start SSR/client UI communicating strictly via API Gateway `/api/*` |

*(The deprecated monolithic backend has been archived under [archive/legacy-backend/](file:///archive/legacy-backend/) with a documented removal plan in [DEPRECATION.md](file:///archive/legacy-backend/DEPRECATION.md).)*

---

## Documentation Index

- [Microservices Architecture](file:///docs/MICROSERVICES_ARCHITECTURE.md)
- [API Documentation](file:///docs/API_DOCUMENTATION.md)
- [Database Architecture](file:///docs/DATABASE_ARCHITECTURE.md)
- [Docker Deployment Guide](file:///docs/DOCKER_DEPLOYMENT.md)
- [AWS ECS Fargate & ECR Deployment Guide](file:///docs/AWS_DEPLOYMENT.md)
- [Monolith-to-Microservices Migration Guide](file:///docs/MIGRATION_GUIDE.md)
- [Cleanup Report](file:///docs/CLEANUP_REPORT.md)
- [Security Audit & Hardening Report](file:///docs/SECURITY_REPORT.md)
- [Final Validation Report](file:///docs/FINAL_VALIDATION_REPORT.md)

---

## Quick Start (Local Development)

1. **Configure Environment**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Populate `JWT_SECRET` (32+ random characters, >=16 unique), `INTERNAL_SERVICE_SECRET` (separate 32+ random characters), and the 7 MongoDB URIs (`AUTH_MONGODB_URI` .. `DASHBOARD_MONGODB_URI`). Never commit `.env`.

2. **Run via Docker Compose**:
   ```powershell
   docker-compose up --build -d
   docker-compose ps
   ```
   - Frontend: `http://localhost:5173`
   - API Gateway: `http://localhost:5000` (`GET /api/health/services`)

3. **Optional Local Seed (Disposable Dev Databases Only)**:
   Set `SEED_ADMIN_PASSWORD`, `SEED_FACULTY_PASSWORD`, and `SEED_STUDENT_PASSWORD` in `.env` or your shell (if omitted in non-production, random per-run passwords are generated without logging plaintext secrets; refuses execution in `NODE_ENV=production` or remote SRV databases unless `ALLOW_REMOTE_SEED=true`):
   ```powershell
   npm.cmd run seed
   ```

4. **Run Automated Tests**:
   ```powershell
   npm.cmd run test:services
   npm.cmd run test:security
   npm.cmd run test:migrations
   npm.cmd run test:e2e
   npm.cmd run test:frontend
   ```
