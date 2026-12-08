# Legacy Monolithic Backend (Archived)

**Status:** Deprecated / Archived — Replaced by `api-gateway/` and `services/*` (7 independent microservices).

## Why This Directory Is Archived

The Smart Campus Management System was decomposed from this modular monolith into seven independently deployable Node.js/Express microservices behind a dedicated API Gateway (`api-gateway/`):

1. `services/auth-service` (port `5001`, database `smart_campus_auth`)
2. `services/student-service` (port `5002`, database `smart_campus_students`)
3. `services/faculty-service` (port `5003`, database `smart_campus_faculty`)
4. `services/course-service` (port `5004`, database `smart_campus_courses`)
5. `services/attendance-service` (port `5005`, database `smart_campus_attendance`)
6. `services/announcement-service` (port `5006`, database `smart_campus_announcements`)
7. `services/dashboard-service` (port `5007`, database `smart_campus_dashboard`)
8. `api-gateway` (port `5000`, public entry point routing `/api/*`)

All runtime features, migration scripts (`scripts/migrations/`), and automated tests (`tests/`, `services/*/tests/`, `api-gateway/tests/`) are decoupled from `backend/` and operate independently against the microservices stack.

## Safe Removal Plan

1. Confirm all data has been migrated and reconciled to the 7 microservice databases using `scripts/migrations/migrate-domain.js` and `scripts/migrations/reconcile-references.js`.
2. Confirm one full release cycle in AWS ECS Fargate has passed with healthy CloudWatch logs and zero rollback triggers.
3. Delete `archive/legacy-backend/` once rollback to the legacy monolith is no longer required.
