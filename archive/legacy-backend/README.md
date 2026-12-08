# Smart Campus Management System — Production Express.js Backend

Production-ready, enterprise-grade Express.js REST API backend for the **Smart Campus Management System**, built with MongoDB, Mongoose, JWT authentication, Role-Based Access Control (RBAC), and Docker containerization.

---

## Table of Contents
- [Architecture & Tech Stack](#architecture--tech-stack)
- [Folder Structure](#folder-structure)
- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Installation & Local Setup](#installation--local-setup)
- [Database Seeding](#database-seeding)
- [Running Automated Tests](#running-automated-tests)
- [Running with Docker Compose](#running-with-docker-compose)
- [API Reference](#api-reference)
- [Security & Production Hardening](#security--production-hardening)
- [Frontend Integration](#frontend-integration)
- [Troubleshooting & Windows PowerShell Notes](#troubleshooting--windows-powershell-notes)

---

## Architecture & Tech Stack

- **Runtime & Framework**: Node.js (LTS), Express.js (v4.21.2)
- **Database**: MongoDB with Mongoose ODM
- **Architecture**: MVC (Model-View-Controller) with decoupled Service Layer
- **Security**:
  - JWT (JSON Web Tokens) with configurable expiration
  - Bcrypt password hashing (10 salt rounds)
  - Helmet HTTP security headers
  - Express Rate Limiting (global and strict auth limiters)
  - Strict CORS whitelist validation
  - Express-Validator input sanitization and schema verification
- **Logging**: Morgan HTTP logger and environment-aware application logger
- **Testing**: Jest + Supertest test suite with 26 automated integration tests
- **Containerization**: Multi-stage Dockerfile and Root Docker Compose orchestration

---

## Folder Structure

```
backend/
├── src/
│   ├── config/
│   │   └── database.js               # MongoDB connection and lifecycle management
│   ├── models/
│   │   ├── User.js                   # Admin, Faculty, Student users with bcrypt
│   │   ├── Student.js                # Student profiles with rollNo / studentId
│   │   ├── Faculty.js                # Faculty profiles and designations
│   │   ├── Course.js                 # Course catalog and faculty assignments
│   │   ├── Attendance.js             # Daily attendance with compound uniqueness
│   │   └── Announcement.js           # Categorized campus announcements
│   ├── controllers/
│   │   ├── authController.js         # Login, setup, profile, and session handlers
│   │   ├── studentController.js      # Student CRUD and filtering
│   │   ├── facultyController.js      # Faculty CRUD and search
│   │   ├── courseController.js       # Course catalog management
│   │   ├── attendanceController.js   # Attendance logging and student filtering
│   │   ├── announcementController.js # Campus broadcasts
│   │   ├── dashboardController.js    # Dynamic MongoDB aggregations
│   │   └── userController.js         # User accounts and self profile edits
│   ├── services/
│   │   ├── authService.js            # Authentication business logic & tokens
│   │   ├── studentService.js         # Student search, pagination, cascades
│   │   ├── facultyService.js         # Faculty queries and unlinking
│   │   ├── courseService.js          # Course management and cascading
│   │   ├── attendanceService.js      # Attendance duplicate prevention & scoping
│   │   ├── announcementService.js    # Announcement sorting and pagination
│   │   ├── dashboardService.js       # Real-time metrics and trend aggregations
│   │   └── userService.js            # User credentials and profile management
│   ├── middleware/
│   │   ├── authMiddleware.js         # Bearer token verification
│   │   ├── roleMiddleware.js         # RBAC (admin, faculty, student)
│   │   ├── errorMiddleware.js        # Centralized errors, duplicates, 404
│   │   └── validateMiddleware.js     # express-validator & ObjectId validation
│   ├── validators/
│   │   ├── authValidator.js          # Credentials & setup validation
│   │   ├── studentValidator.js       # Student field validation
│   │   ├── facultyValidator.js       # Faculty field validation
│   │   ├── courseValidator.js        # Course code and credit validation
│   │   ├── attendanceValidator.js    # Date and status validation
│   │   ├── announcementValidator.js  # Notice title and content checks
│   │   └── userValidator.js          # Account creation & profile checks
│   ├── utils/
│   │   ├── apiResponse.js            # Standardized JSON response helpers
│   │   ├── jwt.js                    # Token signing and verification
│   │   └── logger.js                 # Environment-aware logging
│   ├── routes/
│   │   ├── authRoutes.js             # /api/auth/*
│   │   ├── studentRoutes.js          # /api/students/*
│   │   ├── facultyRoutes.js          # /api/faculty/*
│   │   ├── courseRoutes.js           # /api/courses/*
│   │   ├── attendanceRoutes.js       # /api/attendance/*
│   │   ├── announcementRoutes.js     # /api/announcements/*
│   │   ├── dashboardRoutes.js        # /api/dashboard/*
│   │   ├── userRoutes.js             # /api/users/*
│   │   └── index.js                  # Main API router and /api/health
│   ├── app.js                        # Express app setup and middleware pipeline
│   └── server.js                     # HTTP server listener and graceful shutdown
├── scripts/
│   └── seed.js                       # Comprehensive database seed script
├── tests/
│   ├── setup.js                      # Test database harness
│   ├── health.test.js                # Health check and root tests
│   ├── auth.test.js                  # Login, setup, me, and token tests
│   ├── rbac.test.js                  # Role-based permissions tests
│   ├── student.test.js               # Student CRUD and filtering tests
│   ├── attendance.test.js            # Duplicate prevention & scoping tests
│   ├── cors.test.js                  # CORS whitelist enforcement tests
│   └── errorHandling.test.js         # 400, 404, validation error tests
├── Dockerfile                        # Multi-stage production container image
├── .dockerignore                     # Excludes node_modules, .env, and tests
├── .env.example                      # Documented configuration template
├── package.json                      # Scripts and dependencies
└── README.md                         # Documentation
```

---

## Prerequisites

- **Node.js**: v18 LTS or higher (v20+ recommended)
- **MongoDB**: Local MongoDB instance (`mongodb://localhost:27017/smart_campus`) or MongoDB Atlas URI
- **Docker & Docker Compose**: (Optional, for containerized deployments)

---

## Environment Variables

Create or configure `backend/.env` based on `backend/.env.example`:

```ini
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smart_campus
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_chars
JWT_EXPIRES_IN=1d
FRONTEND_URL=http://localhost:5173
```

> [!NOTE]
> `MONGODB_URI` or `MONGO_URI` are both supported. The connection module automatically trims surrounding whitespace or quotes.

---

## Installation & Local Setup

### On Windows PowerShell:

1. Open PowerShell and navigate to `backend/`:
   ```powershell
   cd backend
   ```

2. If PowerShell script execution policy blocks `npm`, run commands using `npm.cmd`:
   ```powershell
   npm.cmd install
   ```

3. Seed the database with sample administrators, faculty, students, courses, and attendance records:
   ```powershell
   npm.cmd run seed
   ```

4. Start the development server:
   ```powershell
   npm.cmd run dev
   ```
   Or production mode:
   ```powershell
   npm.cmd start
   ```

5. Verify the health check in your browser or terminal:
   ```powershell
   curl http://localhost:5000/api/health
   ```

---

## Database Seeding

The seed script (`scripts/seed.js`) cleans demo data and populates MongoDB with initial accounts and relations:

```powershell
npm.cmd run seed
```

### Seeded Credentials

| Role | Email | Password | Details |
|---|---|---|---|
| **Administrator** | `admin@campus.edu` | `Admin@123456` | Full administrative permissions |
| **Faculty** | `alan.turing@campus.edu` | `Faculty@123456` | Professor (Computer Science) |
| **Faculty** | `grace.hopper@campus.edu` | `Faculty@123456` | Associate Professor (Computer Science) |
| **Faculty** | `katherine.j@campus.edu` | `Faculty@123456` | Professor (Electronics) |
| **Student** | `ada.lovelace@campus.edu` | `Student@123456` | Year 2 Student (`STU101`) |
| **Student** | `john.von@campus.edu` | `Student@123456` | Year 3 Student (`STU102`) |
| **Student** | `claude.shannon@campus.edu` | `Student@123456` | Year 1 Student (`STU103`) |

---

## Running Automated Tests

Run the full automated test suite (7 suites, 26 tests):

```powershell
cd backend
npm.cmd test
```

### Verified Test Suites

- `tests/health.test.js`: Verifies `GET /api/health` returns status `200` and database connectivity status.
- `tests/auth.test.js`: Verifies initial administrator setup, prevents duplicate setups, validates credentials, rejects wrong passwords, and verifies token authorization.
- `tests/rbac.test.js`: Verifies Role-Based Access Control: Students and Faculty are blocked (403) from unauthorized write actions; Admins are permitted.
- `tests/student.test.js`: Tests student creation, duplicate student ID / roll number prevention (409), department filtering, text search, pagination, update, and deletion.
- `tests/attendance.test.js`: Tests attendance logging, compound unique index duplicate prevention (`student + course + date` returns 409), and student data scoping.
- `tests/cors.test.js`: Validates allowed origins (`http://localhost:5173`) vs rejection of unapproved origins.
- `tests/errorHandling.test.js`: Tests malformed ObjectIds (400), non-existent endpoints (404), and validation error formatting.

---

## Running with Docker Compose

Launch the entire stack (MongoDB + Express Backend + React Vite Frontend) with persistent database storage:

From the workspace root directory:

```powershell
docker compose up --build
```

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000/api
- **Health Check**: http://localhost:5000/api/health
- **MongoDB**: Internal containerized network service (`mongodb:27017`) with named volume `mongodb_data`.

To stop the services:
```powershell
docker compose down
```

---

## API Reference

All endpoints return consistent JSON responses:
```json
{
  "success": true,
  "message": "Description",
  "data": { ... },
  "meta": { "total": 100, "page": 1, "limit": 50, "totalPages": 2 }
}
```

### Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/login` | Public | Log in with email and password, returns JWT |
| `GET` | `/api/auth/setup-status` | Public | Returns `{ needsSetup: boolean }` |
| `POST` | `/api/auth/setup` | Public (First admin only) | Creates initial admin account |
| `GET` | `/api/auth/me` | Authenticated | Returns current authenticated user profile |
| `POST` | `/api/auth/logout` | Authenticated | Client-side session acknowledgment |

### User Accounts (`/api/users`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/users` | Admin | List all user logins and roles |
| `POST` | `/api/users` | Admin | Create user login linked to student/faculty |
| `DELETE` | `/api/users/:id` | Admin | Delete user login (preserves student/faculty record) |
| `PUT` | `/api/users/profile` | Authenticated | Update own profile (`name`, `phone`) |

### Students (`/api/students`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/students` | Admin, Faculty | List students with search, department filter, and pagination |
| `GET` | `/api/students/:id` | Admin, Faculty | Get student details |
| `POST` | `/api/students` | Admin | Create student record |
| `PUT` | `/api/students/:id` | Admin | Update student record |
| `DELETE` | `/api/students/:id` | Admin | Delete student record and unlinks user profile |

### Faculty (`/api/faculty`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/faculty` | Admin, Faculty | List faculty with department filtering and pagination |
| `GET` | `/api/faculty/:id` | Admin, Faculty | Get faculty member details |
| `POST` | `/api/faculty` | Admin | Create faculty record |
| `PUT` | `/api/faculty/:id` | Admin | Update faculty record |
| `DELETE` | `/api/faculty/:id` | Admin | Delete faculty member |

### Courses (`/api/courses`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/courses` | Authenticated | List courses with populated assigned faculty |
| `GET` | `/api/courses/:id` | Authenticated | Get course details |
| `POST` | `/api/courses` | Admin | Create course |
| `PUT` | `/api/courses/:id` | Admin | Update course |
| `DELETE` | `/api/courses/:id` | Admin | Delete course |

### Attendance (`/api/attendance`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/attendance` | Authenticated | List attendance records (students automatically scoped to own records) |
| `POST` | `/api/attendance` | Admin, Faculty | Mark attendance (prevents duplicates for student+course+date) |
| `PUT` | `/api/attendance/:id` | Admin, Faculty | Update attendance status |
| `DELETE` | `/api/attendance/:id` | Admin, Faculty | Delete attendance record |

### Announcements (`/api/announcements`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/announcements` | Authenticated | List announcements sorted by date desc |
| `GET` | `/api/announcements/:id` | Authenticated | Get announcement details |
| `POST` | `/api/announcements` | Admin, Faculty | Publish announcement |
| `PUT` | `/api/announcements/:id` | Admin, Faculty | Update announcement |
| `DELETE` | `/api/announcements/:id` | Admin, Faculty | Delete announcement |

### Dashboard Analytics (`/api/dashboard`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/stats` | Authenticated | Dynamic MongoDB analytics: total students, faculty, courses, attendance rate, trend by date, enrollment by department |

### Health Check (`/api/health`)

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Returns server status, uptime, and database connection state |

---

## Security & Production Hardening

1. **Password Hashing**: Passwords are never stored in plain text. Hashed using `bcryptjs` with 10 salt rounds before persistence.
2. **Secrets Protection**: `passwordHash` is configured with `select: false` in Mongoose, ensuring password hashes are never returned in queries or serialization.
3. **HTTP Security Headers**: `helmet` enforces protective headers against cross-site scripting and MIME sniffing.
4. **Rate Limiting**:
   - Authentication routes (`/api/auth/login`, `/api/auth/setup`) are rate-limited to 30 requests per 15-minute window to protect against brute-force attacks.
   - General API routes are protected by a global rate limiter.
5. **CORS Restrictions**: Configured via `FRONTEND_URL` environment variable. Unapproved origins are rejected by the CORS origin handler.
6. **Compound Unique Indexes**: Prevents duplicate attendance logging for the same student, course, and date at the database level.
7. **Stack Traces**: Error middleware automatically suppresses internal stack traces in production environments (`NODE_ENV === 'production'`).

---

## Frontend Integration

The existing React frontend connects to this backend via `frontend/src/services/api.js`:

1. `frontend/.env` is configured with:
   ```ini
   VITE_API_URL=http://localhost:5000/api
   ```
2. The store in `frontend/src/lib/store.ts` handles:
   - Automated token injection via Axios interceptors.
   - Automatic session synchronization (`/api/auth/me`).
   - Dynamic real-time data population for Dashboard, Students, Faculty, Courses, Attendance, and Announcements.

---

## Troubleshooting & Windows PowerShell Notes

### 1. `npm.ps1 cannot be loaded because running scripts is disabled`
If Windows PowerShell reports an execution policy restriction:
- **Solution**: Execute commands using `npm.cmd` instead of `npm`, e.g.:
  ```powershell
  npm.cmd run dev
  npm.cmd test
  ```

### 2. `listen EACCES: permission denied 0.0.0.0:5000`
On Windows, port 5000 is occasionally claimed by Windows HTTP.sys or services such as Laravel Herd (`HerdHelper`):
- **Built-in Resilience**: The server detects when port 5000 is claimed by a system service and automatically starts on fallback port `5001`.
- If running on port `5001`, update `frontend/.env`:
  ```ini
  VITE_API_URL=http://localhost:5001/api
  ```
- Inside Docker Compose, port 5000 is isolated in container networking and works without conflict.

### 3. MongoDB Connection Timeout
If using MongoDB Atlas:
- Ensure your IP address is added to the MongoDB Atlas Network Access whitelist (`0.0.0.0/0` for development).
- Check that your username and password are URL-encoded if they contain special characters.
