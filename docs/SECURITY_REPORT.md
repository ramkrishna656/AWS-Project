# Security Audit & Hardening Report

## 1. Secret Management & Startup Fail-Safe Validation

- **Zero Hardcoded Secrets / Fallbacks**: Verified across `api-gateway/`, all 7 `services/*`, and `frontend/` that zero hardcoded `JWT_SECRET`, `INTERNAL_SERVICE_SECRET`, MongoDB credentials, or API keys exist in runtime source code.
- **Startup Secret Enforcement (`src/config/security.js`)**:
  - Every domain microservice validates that `JWT_SECRET` and `INTERNAL_SERVICE_SECRET` are present, non-placeholder, distinct from each other, at least `32` characters long, and contain at least `16` unique characters, plus a valid `mongodb://` or `mongodb+srv://` URI.
  - `api-gateway` validates `JWT_SECRET` at startup using the same strength criteria.
- **Strict Production Service URL Enforcement**:
  - Updated `resolveServiceUrl()` in [api-gateway/src/config/security.js](file:///api-gateway/src/config/security.js) and the 6 service-calling microservices (`auth-service`, `student-service`, `faculty-service`, `course-service`, `attendance-service`, `dashboard-service`).
  - When `NODE_ENV=production`, missing or malformed `*_SERVICE_URL` variables fail fast at startup and during dispatch instead of falling back to `http://localhost:500x`.
  - Verified by [security-config.test.js](file:///tests/security-config.test.js).

---

## 2. Historical Metadata Exposure & Rotation Recommendation

- During repository inspection, untracked legacy monolith files `backend-task.json` and `backend-task-register.json` at the repository root contained historical AWS metadata (legacy AWS Account ID `821579665418`, IAM user name, legacy Secrets Manager suffix `smart-campus/production-njkBM5`, and prior ECR image digest).
- Both files were removed from the workspace. No plaintext secret values were committed.
- **Recommendation**: If the `smart-campus/production-njkBM5` secret and associated credentials are still active in AWS, rotate `JWT_SECRET`, `INTERNAL_SERVICE_SECRET`, and MongoDB Atlas credentials via AWS Secrets Manager and update ECS services before production rollout.

---

## 3. Development Seeding Hardening

Hardened [seed-microservices.js](file:///scripts/seed-microservices.js):
- Refuses execution when `NODE_ENV=production`.
- Refuses destructive writes to `mongodb+srv://` endpoints unless `ALLOW_REMOTE_SEED=true` is explicitly set.
- Removed hardcoded demo passwords and plaintext credential console logging; reads `SEED_ADMIN_PASSWORD`, `SEED_FACULTY_PASSWORD`, and `SEED_STUDENT_PASSWORD` from environment variables (or generates ephemeral random passwords per local dev run).

---

## 4. Network, Container, Auth & Logging Controls

- **Authentication & RBAC**: All services enforce `HS256` JWT validation (`algorithms: ['HS256']`), `bcryptjs` password hashing in `auth-service`, and route-level `authorize(...)` RBAC.
- **Internal Service Protection**: External `/internal/*` requests are rejected (`403`) at the API Gateway and protected inside every microservice via `internalAuthMiddleware` (`X-Internal-Secret`).
- **Gateway Header Sanitization & Rate Limiting**: API Gateway strips spoofable incoming `x-user-*`, `x-internal-*`, and `x-forwarded-user*` headers before forwarding requests and applies `express-rate-limit` (stricter limiters on `/api/auth/login` and `/api/auth/setup`).
- **Container & Repo Hygiene**:
  - Updated root [.gitignore](file:///./.gitignore) and [frontend/.gitignore](file:///frontend/.gitignore) to ignore `.env`, `.env.*`, and `*.env` while keeping `!.env.example`.
  - Updated [frontend/Dockerfile](file:///frontend/Dockerfile) to drop privileges to `USER node`; all 9 Dockerfiles run non-root (`USER node`) with `.dockerignore` excluding `.env*`, tests, and logs.
