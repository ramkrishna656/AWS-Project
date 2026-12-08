# Smart Campus API Documentation

All browser and client traffic enters through the **API Gateway** (`http://localhost:5000` locally, or `/api/*` via AWS ALB in production). Direct access to internal service endpoints (`/internal/*`) is blocked at the gateway (`403 Forbidden`) and protected on each service by `X-Internal-Secret`.

---

## Gateway & Health Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/livez` | Public | Process liveness probe (`200 OK`) |
| `GET` | `/health`, `/api/health` | Public | Gateway readiness probe |
| `GET` | `/readyz` | Public | Returns `200` if all 7 downstream services return `200` on `/readyz`, else `503` |
| `GET` | `/api/health/services` | Public | Aggregated health and latency report across all 7 microservices |

Each microservice (`5001`–`5007`) also exposes `GET /livez`, `GET /readyz`, and `GET /health` on its internal port for Docker and ECS Fargate container healthchecks.

---

## Authentication & Accounts (`services/auth-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public (rate-limited) | Validate email/password and return signed `HS256` JWT + enriched user |
| `GET` | `/api/auth/setup-status` | Public | Returns whether initial admin account setup is still required |
| `POST` | `/api/auth/setup` | Public (first admin only) | Creates the initial administrator account (`403` once an admin exists) |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user and linked student/faculty profile |
| `POST` | `/api/auth/logout` | Authenticated | Stateless logout acknowledgement |
| `POST` | `/api/auth/verify` | Authenticated / Bearer | Verify JWT validity and decoded payload |
| `GET` | `/api/accounts` | `admin` | List all user accounts with batch-enriched student/faculty profiles |
| `POST` | `/api/accounts` | `admin` | Create user login and link student/faculty profile via S2S API |
| `DELETE` | `/api/accounts/:id` | `admin` | Delete user login (blocked for self-delete) and enqueue profile unlink outbox event |
| `GET` | `/api/accounts/profile` | Authenticated | Retrieve authenticated user profile |
| `PUT` | `/api/accounts/profile` | Authenticated | Update authenticated user `name` and `phone` |

*Compatibility alias:* `/api/users/*` proxies to the same account handlers as `/api/accounts/*`.

---

## Students (`services/student-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/students` | `admin`, `faculty` | Search (`search`), filter (`department`, `status`, `year`), paginate (`page`, `limit`) |
| `GET` | `/api/students/:id` | `admin`, `faculty` | Retrieve student details by ID |
| `GET` | `/api/students/profile/me` | `student` | View authenticated student's own record |
| `PUT` | `/api/students/profile/me` | `student` | Update authenticated student's contact details |
| `POST` | `/api/students` | `admin` | Create student record (enforces unique `studentId` and `email`) |
| `PUT` | `/api/students/:id` | `admin` | Update student record |
| `DELETE` | `/api/students/:id` | `admin` | Delete student and cascade-clean enrollments, attendance, and auth user link |

---

## Faculty (`services/faculty-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/faculty` | `admin`, `faculty` | List/search/filter faculty profiles |
| `GET` | `/api/faculty/:id` | `admin`, `faculty` | Retrieve faculty member details |
| `GET` | `/api/faculty/:id/assignments` | `admin`, `faculty` | Retrieve assigned courses from Course Service |
| `GET` | `/api/faculty/profile/me` | `faculty`, `admin` | View authenticated faculty profile |
| `POST` | `/api/faculty` | `admin` | Create faculty record |
| `PUT` | `/api/faculty/:id` | `admin` | Update faculty record |
| `DELETE` | `/api/faculty/:id` | `admin` | Delete faculty record and unlink courses & auth user via outbox/S2S |

---

## Courses (`services/course-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/courses` | Authenticated | List courses enriched with assigned faculty summaries |
| `GET` | `/api/courses/:id` | Authenticated | Retrieve single course with assigned faculty details |
| `POST` | `/api/courses` | `admin` | Create course (validates unique `courseCode`) |
| `PUT` | `/api/courses/:id` | `admin` | Update course metadata |
| `PUT` | `/api/courses/:id/assign-faculty` | `admin` | Assign or unassign faculty (`facultyId` validated via Faculty Service) |
| `GET` | `/api/courses/:id/enrollments` | Authenticated | List enrolled student details for a course |
| `POST` | `/api/courses/:id/enroll` | `admin`, `faculty` | Enroll a student (`studentId` validated via Student Service) |
| `DELETE` | `/api/courses/:id/enroll/:studentId` | `admin`, `faculty` | Remove student enrollment |
| `DELETE` | `/api/courses/:id` | `admin` | Delete course and enqueue attendance cleanup event |

---

## Attendance (`services/attendance-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/attendance` | Authenticated | List attendance (students automatically scoped to own student ID) |
| `GET` | `/api/attendance/percentage` | Authenticated | Calculate attendance percentage (`Present = 1`, `Late = 0.5`, `Absent = 0`) |
| `GET` | `/api/attendance/reports` | `admin`, `faculty` | Generate course-level attendance reports |
| `POST` | `/api/attendance` | `admin`, `faculty` | Mark attendance (`409 Conflict` on duplicate `student + course + date`) |
| `PUT` | `/api/attendance/:id` | `admin`, `faculty` | Update attendance status |
| `DELETE` | `/api/attendance/:id` | `admin`, `faculty` | Delete attendance record |

---

## Announcements (`services/announcement-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/announcements` | Authenticated | List announcements filtered by caller's role visibility |
| `GET` | `/api/announcements/:id` | Authenticated | Retrieve single announcement (enforces visibility) |
| `POST` | `/api/announcements` | `admin`, `faculty` | Create announcement |
| `PUT` | `/api/announcements/:id` | `admin`, `faculty` | Update announcement |
| `PATCH` | `/api/announcements/:id/visibility` | `admin`, `faculty` | Update `visibility` (`all`, `students`, `faculty`, `admin`) |
| `POST` | `/api/announcements/:id/publish` | `admin`, `faculty` | Publish announcement and record `publishedAt` |
| `DELETE` | `/api/announcements/:id` | `admin`, `faculty` | Delete announcement |

---

## Dashboard (`services/dashboard-service`)

| Method | Path | Access | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/stats` | Authenticated | Returns `summary`, `attendanceTrend`, `enrollmentByDepartment`, `recentAnnouncements`, `recentRegistrations`, and `serviceStatus` (uses cached `DashboardSnapshot` fallback if any domain service degrades) |
