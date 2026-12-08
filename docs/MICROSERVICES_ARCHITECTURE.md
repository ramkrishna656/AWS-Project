# Smart Campus Management System — Microservices Architecture

## 1. System Topology

The system decomposes the legacy modular monolith into **seven autonomous Express microservices** behind an **API Gateway** and a **React / TanStack Start** web frontend. Every backend service runs in its own container, owns its Express app, middleware, controllers, business logic, validators, health/readiness endpoints, `package-lock.json`, and dedicated MongoDB database.

```mermaid
flowchart TB
  Client["React / TanStack Frontend (:5173)"]
  ALB["AWS Application Load Balancer"]
  GW["API Gateway (:5000)\nCORS · Rate Limit · JWT Verification · Header Sanitization"]

  Auth["Auth Service (:5001)"]
  Student["Student Service (:5002)"]
  Faculty["Faculty Service (:5003)"]
  Course["Course Service (:5004)"]
  Attendance["Attendance Service (:5005)"]
  Announcement["Announcement Service (:5006)"]
  Dashboard["Dashboard Service (:5007)"]

  Client --> ALB --> GW
  GW -->|/api/auth/* & /api/accounts/* & /api/users/*| Auth
  GW -->|/api/students/*| Student
  GW -->|/api/faculty/*| Faculty
  GW -->|/api/courses/*| Course
  GW -->|/api/attendance/*| Attendance
  GW -->|/api/announcements/*| Announcement
  GW -->|/api/dashboard/*| Dashboard
```

---

## 2. Service-to-Service Communication & Outbox Reliability

External clients cannot access `/internal/*` paths (blocked at the API Gateway with HTTP `403`, and protected inside each service by `internalAuthMiddleware` requiring `X-Internal-Secret`).

```mermaid
flowchart LR
  Dash["Dashboard Service"] -->|GET /internal/students/stats| Stu["Student Service"]
  Dash -->|GET /internal/faculty/stats| Fac["Faculty Service"]
  Dash -->|GET /internal/courses/stats| Crs["Course Service"]
  Dash -->|GET /internal/attendance/stats| Att["Attendance Service"]
  Dash -->|GET /internal/announcements/recent| Ann["Announcement Service"]

  Auth["Auth Service"] <-->|"GET/PATCH /internal/students/:id(/link-user)"| Stu
  Auth <-->|"GET/PATCH /internal/faculty/:id(/link-user)"| Fac

  Crs -->|GET/POST /internal/faculty/*| Fac
  Crs -->|GET /internal/students/:id| Stu
  Crs -->|DELETE /internal/attendance/by-course/:id| Att

  Att -->|GET/POST /internal/students/*| Stu
  Att -->|GET/POST /internal/courses/*| Crs
  Stu -->|DELETE /internal/attendance/by-student/:id| Att
  Fac -->|PATCH /internal/courses/unlink-faculty/:id| Crs
```

### Key Reliability Patterns
1. **Explicit Production Service Discovery**: When `NODE_ENV=production`, `resolveServiceUrl()` in `src/config/security.js` (each calling service and `api-gateway`) rejects missing or non-HTTP(S) `*_SERVICE_URL` variables instead of falling back to `http://localhost:500x`.
2. **Timeouts & Retries (`internalClient.js`)**: Inter-service requests enforce `AbortController` timeouts (`SERVICE_TIMEOUT_MS`, default `4000ms` at services, `5000ms`–`8000ms` at gateway) and retry idempotent `GET` requests with exponential backoff on `502`/`503`/`504` and socket errors.
3. **Transactional Outbox (`OutboxEvent` + `outboxProcessor.js`)**: Cross-service cleanup and unlinking events (`user.deleted`, `student.deleted`, `faculty.deleted`, `course.deleted`) in `auth-service`, `student-service`, `faculty-service`, and `course-service` persist an `OutboxEvent` in the service's own MongoDB database before dispatch. A background worker retries failed deliveries with exponential backoff + jitter and marks exhausted events as `failed` (inspectable via authenticated `GET /internal/outbox`).
4. **Graceful Degradation (`DashboardService`)**: Aggregates stats with `Promise.allSettled` across the 5 domain services, caches read-only `DashboardSnapshot` records in `smart_campus_dashboard`, and falls back to the latest snapshot when downstream services are degraded.
5. **Health & Readiness Probes**:
   - `GET /livez`: Process liveness (`200 ok`).
   - `GET /readyz` and `GET /health`: Returns `200` only when required dependencies (MongoDB `readyState === 1`, or all 7 downstream `/readyz` checks at `api-gateway`) are healthy; otherwise returns `503`.

---

## 3. Authentication & Authorization Flow

```mermaid
sequenceDiagram
  autonumber
  actor Browser as React Frontend
  participant GW as API Gateway (:5000)
  participant Auth as Auth Service (:5001)
  participant Svc as Domain Service (:5002–:5007)

  Browser->>GW: POST /api/auth/login (email, password)
  GW->>Auth: Forward login (public route)
  Auth->>Auth: Compare bcrypt hash, issue HS256 JWT
  Auth-->>GW: 200 OK { user, token }
  GW-->>Browser: 200 OK { user, token }

  Browser->>GW: Protected API request + Bearer <JWT>
  GW->>GW: Strip spoofable x-* headers & verify HS256 JWT
  alt Invalid or Missing Token
    GW-->>Browser: 401 Unauthorized
  else Valid Token
    GW->>Svc: Forward Authorization + X-User-Id / X-User-Role / X-Request-Id
    Svc->>Svc: Independently verify HS256 JWT + enforce RBAC
    Svc-->>GW: JSON response
    GW-->>Browser: JSON response
  end
```
