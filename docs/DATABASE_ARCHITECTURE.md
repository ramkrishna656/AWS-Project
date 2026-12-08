# Database Architecture (Database-per-Microservice)

Smart Campus enforces strict **database ownership** using MongoDB Atlas. No microservice ever imports another microservice's Mongoose models or connects to another service's database.

---

## Database Ownership Mapping

| Microservice | Env Override | Default Database Name | Collections Owned |
|---|---|---|---|
| **API Gateway** | N/A | None | Stateless proxy (no DB connection) |
| **Auth Service** | `AUTH_MONGODB_URI` | `smart_campus_auth` | `users`, `outboxevents` |
| **Student Service** | `STUDENT_MONGODB_URI` | `smart_campus_students` | `students`, `outboxevents` |
| **Faculty Service** | `FACULTY_MONGODB_URI` | `smart_campus_faculty` | `faculties`, `outboxevents` |
| **Course Service** | `COURSE_MONGODB_URI` | `smart_campus_courses` | `courses`, `outboxevents` |
| **Attendance Service** | `ATTENDANCE_MONGODB_URI` | `smart_campus_attendance` | `attendances` |
| **Announcement Service** | `ANNOUNCEMENT_MONGODB_URI` | `smart_campus_announcements` | `announcements` |
| **Dashboard Service** | `DASHBOARD_MONGODB_URI` | `smart_campus_dashboard` | `dashboardsnapshots` |

Each service checks its service-specific URI variable first (e.g. `AUTH_MONGODB_URI`), then falls back to the container-injected `MONGODB_URI` configured in Docker Compose or ECS Task Definitions. Startup fails immediately if the URI is missing or invalid (`^mongodb(\+srv)?:\/\/`).

---

## Cross-Service Data Integrity Without Shared Joins

1. **Logical Foreign Keys (No Cross-DB Mongoose `.populate()`)**:
   - References such as `User.studentProfile`, `Course.assignedFaculty`, `Course.enrolledStudents[]`, and `Attendance.student` store MongoDB `ObjectId`s referencing records owned by another service.
   - Read enrichment happens via authenticated internal batch/lookup REST endpoints (`/internal/students/batch`, `/internal/faculty/batch`, `/internal/courses/*`).
2. **Idempotent Transactional Outbox Cleanup**:
   - Deleting a user, student, faculty, or course stores a durable `OutboxEvent` document in the originating service's `outboxevents` collection before dispatching cleanup HTTP calls (`/internal/attendance/by-student/:id`, `/internal/courses/unenroll-student/:id`, `/internal/courses/unlink-faculty/:id`, `/internal/auth/unlink-user`).
   - Background workers (`outboxProcessor.js`) retry transient failures with exponential backoff + jitter up to `OUTBOX_MAX_ATTEMPTS`.
3. **Zero Sensitive Password Leakage**:
   - Only `auth-service` (`smart_campus_auth.users`) stores `passwordHash` (`bcryptjs`).
   - `passwordHash` is stripped from `toJSON()` responses and is never copied to `Student`, `Faculty`, or `DashboardSnapshot`.
4. **Least-Privilege MongoDB Atlas Credentials (Production Recommendation)**:
   - Provision dedicated database users per microservice scoped strictly (`readWrite`) to that service's assigned database (`smart_campus_auth`, `smart_campus_students`, etc.) in MongoDB Atlas.
