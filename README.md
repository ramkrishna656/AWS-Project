# Smart Campus Management System

A web application for managing campus records and day-to-day academic information. The repository currently contains a React web client, an Express REST API, and a MongoDB-backed Docker Compose configuration. Users with administrator, faculty, and student roles see permissions enforced by the API.

## Project overview

The system provides a shared place to maintain student and faculty profiles, courses, attendance, announcements, and dashboard summaries. The frontend is built with React and TanStack Start; it calls the backend JSON API, which stores records in MongoDB through Mongoose.

### Implemented capabilities

- First-administrator setup, login, profile lookup, and logout acknowledgement.
- Role-based user accounts and self-service profile updates.
- Student, faculty, and course record management.
- Attendance recording with student-specific read scoping and duplicate prevention per student, course, and date.
- Announcement management and dashboard summaries.
- Frontend routes for dashboard, login, students, faculty, courses, attendance, announcements, accounts, and profile.
- Dockerfiles for frontend and backend, plus Compose services for MongoDB, the API, and the web client.

### Scope and deployment status

The files in the repository configure local Docker Compose. No AWS account, ECS task definition, ECR workflow, load balancer, or deployed environment is configured here. An AWS deployment outline is included below as a proposal only.

## Technology stack

| Area | Implementation |
|---|---|
| Frontend | React 19, TypeScript, TanStack Start and Router, Vite 8 |
| Styling and UI | Tailwind CSS 4, Radix UI primitives, Lucide React |
| Frontend data and forms | Axios, TanStack Query, React Hook Form, Zod |
| Backend | Node.js 20 container image, Express 4 |
| Database | MongoDB 7 container image, Mongoose 8 |
| Authentication | JWT (`jsonwebtoken`) and password hashing with `bcryptjs` |
| API validation and security | `express-validator`, Helmet, CORS, `express-rate-limit` |
| Logging | Morgan and a small application logger |
| Containers | Docker multi-stage builds and Docker Compose |
| Tests | Jest and Supertest on the backend; Vitest and Testing Library on the frontend |

Dependency versions above reflect the package manifests and Dockerfiles. Package ranges are used for most dependencies; see [frontend/package.json](frontend/package.json) and [backend/package.json](backend/package.json) for the exact declared ranges.

## Architecture

```mermaid
flowchart LR
  Browser[Browser / React frontend]
  Web[Frontend server and Vite proxy]
  API[Express REST API]
  DB[(MongoDB)]
  Browser -->|HTTP / JSON, Bearer JWT| Web
  Web -->|/api requests| API
  API -->|Mongoose| DB
```

During local development, Vite serves the frontend on port `5173` and proxies `/api` requests to the backend. In Compose, the browser reaches the frontend on `5173` and the API on host port `5001`; the API reaches MongoDB over the private `campus_net` bridge network. The Compose database uses the named `mongodb_data` volume.

## Repository layout

```text
.
├── docker-compose.yml
├── frontend/
│   ├── src/
│   │   ├── components/       # Application shell and shared UI components
│   │   ├── routes/           # TanStack Start pages
│   │   ├── services/api.js   # Axios API client and token interceptor
│   │   ├── lib/              # Shared state, utilities, and error helpers
│   │   └── test/             # Frontend tests and setup
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
└── backend/
    ├── src/
    │   ├── config/           # MongoDB connection
    │   ├── controllers/      # HTTP handlers
    │   ├── middleware/       # Authentication, roles, validation, errors
    │   ├── models/           # Mongoose data models
    │   ├── routes/           # API routes
    │   ├── services/         # Data access and business logic
    │   └── validators/       # Request validation rules
    ├── scripts/seed.js       # Demo data initializer (clears existing data)
    ├── tests/                # Jest and Supertest tests
    ├── Dockerfile
    ├── .env.example
    └── package.json
```

## Prerequisites

- Node.js 20 or newer and npm for local development. The Dockerfiles use Node.js 20 Alpine.
- MongoDB locally or a compatible MongoDB connection string. MongoDB 7 is used by Compose.
- Docker Engine with the Docker Compose plugin for the containerized setup.

There is no root-level `package.json`; install and run the frontend and backend from their own directories.

## Environment configuration

The backend reads `backend/.env` when started through `backend/src/server.js`. A variable-name template exists at [backend/.env.example](backend/.env.example). There is no frontend `.env.example`; Vite reads frontend variables from the shell or local env files.

### Backend

| Variable | Required? | Purpose |
|---|---|---|
| `PORT` | No | HTTP port; defaults to `5000`. If the port is unavailable, the server retries on the next port. |
| `NODE_ENV` | No | Runtime mode. Defaults to `development` when reporting status; set to `production` for production behavior. |
| `MONGODB_URI` | No* | MongoDB connection string. Takes precedence if set. |
| `MONGO_URI` | No* | Alternate MongoDB connection variable used by the example file. |
| `JWT_SECRET` | No* | Secret for signing and verifying bearer tokens. Supply a long, random, private value for every real deployment. |
| `JWT_EXPIRES_IN` | No | JWT lifetime; defaults to `1d`. Accepts values understood by `jsonwebtoken`. |
| `FRONTEND_URL` | No | Additional allowed browser origin(s) for CORS. Multiple origins can be comma-separated. |

\* The code has local fallback values for the MongoDB URI and JWT secret, but those defaults are for development convenience and must not be relied on in a deployed environment. The backend accepts either MongoDB variable; `MONGODB_URI` takes precedence over `MONGO_URI`.

### Frontend

| Variable | Required? | Purpose |
|---|---|---|
| `VITE_API_URL` | No | API base URL used by the Axios client. Defaults to `/api`. Set it to a full API URL when the browser should call the API directly. |
| `VITE_BACKEND_URL` | No | Vite development proxy target for `/api`. Defaults to `http://localhost:5001`; set it to the port where your local backend is listening. |

Only expose public configuration through `VITE_` variables. Values are included in frontend code at build time and are not secret.

### Compose configuration

The root `docker-compose.yml` supplies the service settings directly: MongoDB URI, API port, JWT settings, frontend origin, and frontend API URL. The Compose file currently contains a static JWT secret setting. Replace it with a secure runtime secret before using Compose outside an isolated local environment; do not copy secrets into source control.

## Local setup

The repository URL is `https://github.com/ramkrishna656/swift-web-studio.git`.

```powershell
git clone https://github.com/ramkrishna656/swift-web-studio.git
cd swift-web-studio
```

Start a local MongoDB instance first (for example, with the MongoDB Community Server), listening at `mongodb://localhost:27017`.

In PowerShell, create the backend environment file and install dependencies:

```powershell
Copy-Item backend/.env.example backend/.env
Set-Location backend
npm.cmd ci
```

Edit `backend/.env` and set `JWT_SECRET` to a private random value. The example uses `MONGO_URI=mongodb://localhost:27017/smart_campus`; it is also possible to use `MONGODB_URI` instead. Keep MongoDB running.

In a first terminal, start the API:

```powershell
Set-Location backend
npm.cmd run dev
```

In a second terminal, install and start the frontend. The Vite proxy defaults to port `5001`, so point it at the backend's default local port `5000`:

```powershell
Set-Location frontend
npm.cmd ci
$env:VITE_BACKEND_URL = 'http://localhost:5000'
npm.cmd run dev
```

Open [http://localhost:5173](http://localhost:5173). The login page offers first-administrator setup when the database has no administrator. After setup, sign in with that account. Alternatively, the optional seed script creates sample records, but it first deletes all documents in the application's collections; only run it against a disposable database.

Check API health at [http://localhost:5000/api/health](http://localhost:5000/api/health). If the backend reports that it selected a fallback port, update `VITE_BACKEND_URL` to that port and restart Vite.

## Docker Compose

From the repository root, build and start all three services:

```sh
docker compose up --build
```

| Service | Compose name | Host access | Notes |
|---|---|---|---|
| Frontend | `frontend` | `http://localhost:5173` | Container listens on `5173`. |
| Backend | `backend` | `http://localhost:5001` | Host `5001` maps to container `5000`; health check is `/api/health`. |
| MongoDB | `mongodb` | Not published to host | Internal service at `mongodb:27017`; data persists in `mongodb_data`. |

Useful Compose commands:

```sh
docker compose ps
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f mongodb
docker compose down
```

`docker compose down` keeps the named database volume. Do not add `--volumes` unless you intend to permanently remove the persisted MongoDB data.

To build images individually, from the root:

```sh
docker build -t smart-campus-backend ./backend
docker build --build-arg VITE_API_URL=http://localhost:5001/api -t smart-campus-frontend ./frontend
```

The frontend build argument sets the API URL embedded in the built client. For a deployed environment, replace the localhost URL with the public API or load-balancer URL before building. The Compose frontend already passes its local host API URL as a build argument.

## API reference

Base URL: `http://localhost:5000/api` in a standard local run, or `http://localhost:5001/api` with the supplied Compose port mapping. Send JSON with `Content-Type: application/json`. Protected routes require `Authorization: Bearer <token>`; the login and setup endpoints return a token. The frontend stores the token in browser `localStorage` and attaches it to API calls.

Successful responses use this envelope (list endpoints also include `meta`):

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { "id": "<user-id>", "name": "Campus Administrator", "email": "admin@example.edu", "role": "admin" },
    "token": "<jwt>"
  }
}
```

Errors use `{ "success": false, "message": "...", "errors": [...] }` when field details are available. Common statuses are `400` validation or invalid ID, `401` missing/invalid/expired token or credentials, `403` insufficient role, `404` missing route or record, `409` duplicate unique value, and `500` unexpected server error. Development errors may include stack details.

### Health

| Method and route | Access | Behavior |
|---|---|---|
| `GET /api/health` | Public | Health JSON containing server uptime, timestamp, environment, and MongoDB state. |
| `GET /` | Public, outside `/api` | API name, version, documentation path, and running status. |
| `GET /health` | Public, outside `/api` | Redirects to `/api/health`. |

### Authentication — `/auth`

| Method and route | Access | Request | Behavior |
|---|---|---|---|
| `POST /auth/login` | Public | `{ "email": "admin@example.edu", "password": "<password>" }` | Returns user and JWT; invalid credentials return `401`. |
| `GET /auth/setup-status` | Public | — | Returns whether first-admin setup is needed and the admin count. |
| `POST /auth/setup` | Public, only before any admin exists | `{ "name": "Campus Administrator", "email": "admin@example.edu", "password": "<password>" }` | Creates the first admin and returns user and JWT. Name may also be supplied as `fullName`; password must be at least six characters. |
| `GET /auth/me` | Authenticated | — | Returns the current user and linked student/faculty profile when present. |
| `POST /auth/logout` | Authenticated | — | Returns a logout acknowledgement. JWTs are stateless; the server does not revoke the token. |

### Users and profiles — `/users`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /users` | Admin | — | Lists user accounts with linked student/faculty profile information. |
| `POST /users` | Admin | `{ "name": "Alex Example", "email": "alex@example.edu", "password": "<password>", "role": "student", "recordId": "<student-id>" }` | Creates a login; student/faculty roles require a corresponding `recordId`. `name` may be `fullName`. |
| `DELETE /users/:id` | Admin | Path: user MongoDB ObjectId | Deletes the login and unlinks related profiles. The current admin cannot delete their own account. |
| `PUT /users/profile` | Authenticated | `{ "name": "Updated Name", "phone": "555-0100" }` | Updates the signed-in user's own name and optional phone. |

### Students — `/students`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /students` | Admin, faculty | `search`, `department`, `status`, `page`, `limit`, `sortBy`, `sortOrder` | Paginated list; search matches name, student ID, or email. Defaults: page `1`, limit `50`, name ascending. |
| `GET /students/:id` | Admin, faculty | Path: student ObjectId | Returns one record, including linked user summary. |
| `POST /students` | Admin | Example below | Creates a student record. `studentId` can also be sent as `rollNo`. |
| `PUT /students/:id` | Admin | Path: student ObjectId; partial student fields | Updates a student record. |
| `DELETE /students/:id` | Admin | Path: student ObjectId | Deletes the student and clears user links; attendance records are not removed here. |

```json
{
  "name": "Ada Example",
  "studentId": "STU201",
  "email": "ada@example.edu",
  "department": "Computer Science",
  "semester": 3,
  "year": "2",
  "phone": "555-0101",
  "status": "Active"
}
```

### Faculty — `/faculty`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /faculty` | Admin, faculty | `search`, `department`, `status`, `page`, `limit`, `sortBy`, `sortOrder` | Paginated list; search matches name, employee ID, or email. Defaults: page `1`, limit `50`, name ascending. |
| `GET /faculty/:id` | Admin, faculty | Path: faculty ObjectId | Returns one record and linked user summary. |
| `POST /faculty` | Admin | `{ "name": "Dr. Example", "employeeId": "FAC010", "email": "faculty@example.edu", "department": "Computer Science", "designation": "Professor", "status": "Active" }` | Creates a faculty record. |
| `PUT /faculty/:id` | Admin | Path: faculty ObjectId; partial faculty fields | Updates a record. |
| `DELETE /faculty/:id` | Admin | Path: faculty ObjectId | Deletes faculty and unlinks assigned courses and user profiles. |

### Courses — `/courses`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /courses` | Any authenticated role | `search`, `department`, `facultyId`, `page`, `limit`, `sortBy`, `sortOrder` | Paginated list; searches course code/name and populates assigned faculty. Defaults: page `1`, limit `50`, course code ascending. |
| `GET /courses/:id` | Any authenticated role | Path: course ObjectId | Returns one course with assigned faculty. |
| `POST /courses` | Admin | `{ "courseCode": "CS201", "courseName": "Data Structures", "department": "Computer Science", "credits": 4, "assignedFaculty": "<faculty-id>" }` | Creates a course. `code`, `name`, and `facultyId` are accepted aliases. |
| `PUT /courses/:id` | Admin | Path: course ObjectId; partial course fields | Updates a course. |
| `DELETE /courses/:id` | Admin | Path: course ObjectId | Deletes the course and its attendance records. |

### Attendance — `/attendance`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /attendance` | Any authenticated role | `studentId`, `courseId`, `date`, `status`, `page`, `limit`, `sortBy`, `sortOrder` | Paginated list; student accounts are always scoped to their own attendance. Defaults: page `1`, limit `100`, date descending. |
| `POST /attendance` | Admin, faculty | `{ "studentId": "<student-id>", "courseId": "<course-id>", "date": "2026-10-22", "status": "Present" }` | Records attendance. `student` and `course` are accepted instead of the `...Id` aliases. Duplicate student/course/date returns `409`. |
| `PUT /attendance/:id` | Admin, faculty | Path: attendance ObjectId; `{ "status": "Late" }` | Changes status (`Present`, `Absent`, or `Late`). |
| `DELETE /attendance/:id` | Admin, faculty | Path: attendance ObjectId | Deletes an attendance record. |

### Announcements — `/announcements`

| Method and route | Access | Request/query | Behavior |
|---|---|---|---|
| `GET /announcements` | Any authenticated role | `search`, `category`, `page`, `limit`, `sortBy`, `sortOrder` | Paginated list; searches title, content, and category. Defaults: page `1`, limit `50`, published date descending. |
| `GET /announcements/:id` | Any authenticated role | Path: announcement ObjectId | Returns one announcement. |
| `POST /announcements` | Admin, faculty | `{ "title": "Campus notice", "content": "Notice text", "category": "Academic" }` | Creates an announcement. Author defaults to the current user's name; category defaults to `General`. |
| `PUT /announcements/:id` | Admin, faculty | Path: announcement ObjectId; partial announcement fields | Updates an announcement. |
| `DELETE /announcements/:id` | Admin, faculty | Path: announcement ObjectId | Deletes an announcement. |

### Dashboard — `/dashboard`

| Method and route | Access | Behavior |
|---|---|---|
| `GET /dashboard/stats` | Any authenticated role | Returns counts, attendance rate and trend, enrollment by department, recent announcements, and recent student registrations. Student attendance/course totals are scoped to that student; campus-wide counts remain included. |

For example, log in and call the API with a bearer token:

```sh
curl http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.edu","password":"<password>"}'
```

## Data model

The backend defines six Mongoose models. MongoDB stores documents; there is no separate relational migration system.

| Model | Main fields and rules | Relationships and indexes |
|---|---|---|
| `User` | Name, unique normalized email, hidden password hash, role (`admin`, `faculty`, `student`), phone, timestamps | Optional references to a student or faculty profile; role is indexed. Password hashes use bcrypt with 10 salt rounds. |
| `Student` | Name, unique student ID and email, department, semester (1–8), year, phone, enrollment date, status | Optional linked user; text index on name, ID, and email. |
| `Faculty` | Name, unique employee ID and email, department, designation, status | Optional linked user; text index on name, employee ID, and email. |
| `Course` | Unique course code, name, department, credits (1–10) | Optional assigned faculty; text index on code and name. |
| `Attendance` | Student reference, course reference, date (`YYYY-MM-DD`), status (`Present`, `Absent`, `Late`) | Unique compound index on student + course + date; references student and course. |
| `Announcement` | Title, content, category, author, published date | Text index on title, content, and category. |

Mongoose timestamps are enabled for all models. Unique identifiers and emails are enforced by unique indexes. The seed script creates example entities and relationships, but it also clears all documents in these six collections before inserting them. There is no versioned migration workflow. Back up MongoDB using your normal MongoDB backup process before maintenance or data changes.

## Authentication and security

- Login issues a signed JWT; protected routes require a bearer token and reload the user from MongoDB on each request.
- Passwords are hashed with `bcryptjs`; the password hash field is excluded from normal reads and JSON serialization.
- Role middleware restricts writes and selected reads. Students may only read their own attendance, while administrators and faculty may read student/faculty lists.
- Helmet sets security headers. CORS allows built-in local development origins and configured `FRONTEND_URL` origins; in non-production mode it also permits localhost origins on arbitrary ports.
- Global API rate limiting is 500 requests per 15 minutes; login and first-admin setup are limited to 30 per 15 minutes. Rate limits are disabled in test mode.
- Request validators check common required fields and ID formats. Express JSON and URL-encoded body parsers accept up to 10 MB.
- Logout is an acknowledgement only; JWTs are not revoked server-side. The browser stores the token in `localStorage`.
- A development fallback JWT secret exists in code, and the Compose file contains a static secret setting. Set a strong secret outside source control before deployment. The first-admin setup route is public and relies on the absence of an existing admin; protect a fresh deployment during initial bootstrap.

## Tests and quality checks

Run each suite from its own package directory:

```sh
cd backend
npm test
```

```sh
cd frontend
npm test
```

Backend tests use Jest, Supertest, and `mongodb-memory-server`; test files cover health, auth, role-based access, students, attendance, CORS, and error handling. Frontend test files cover routing and attendance, with Vitest and Testing Library. The package scripts also define frontend `npm run lint` and `npm run build`. These are available commands; this README task did not execute them, so it makes no claim that they currently pass.

## AWS deployment outline (proposed)

No AWS configuration or deployment was verified in this repository. A possible deployment would be:

1. Build the backend and frontend Docker images and push them to separate Amazon ECR repositories.
2. Create an ECS cluster and run the containers as Fargate tasks in private subnets. Use an Application Load Balancer for public HTTPS traffic and route frontend/API traffic appropriately.
3. Use MongoDB Atlas or another managed MongoDB service reachable from the VPC; do not run production data in an ephemeral task filesystem.
4. Store `JWT_SECRET` and database credentials in AWS Secrets Manager or Systems Manager Parameter Store and inject them into task definitions. Do not use the checked-in Compose values.
5. Configure IAM task execution/task roles with least privilege, security groups with only required ingress, and CloudWatch log groups/alarms.
6. Set the frontend API URL to the real API endpoint when building the frontend image, and set `FRONTEND_URL` to the exact deployed browser origin.

This outline requires environment-specific networking, TLS, health checks, scaling, secrets, and data backup decisions. It is not evidence that the application is deployed or AWS-ready without further configuration and validation.

## Troubleshooting

| Symptom | Checks |
|---|---|
| Frontend cannot reach API | Confirm API health at `/api/health`; set `VITE_BACKEND_URL` to the actual local backend port for Vite proxying, or `VITE_API_URL` to the intended direct API URL. Restart Vite after changing env variables. |
| CORS error | Check the browser origin and `FRONTEND_URL`. The frontend and backend should use consistent hostnames (`localhost` vs `127.0.0.1` are distinct origins). |
| MongoDB connection failure | Ensure MongoDB is running and reachable at the configured URI. In Compose, use `mongodb:27017` from the backend container, not `localhost`. |
| Missing or invalid JWT | Sign in again and send `Authorization: Bearer <token>`. Ensure the frontend and backend use the same API and JWT configuration. |
| `400` validation response | Check required fields and allowed enum values; response `errors` lists field-level validation details when available. |
| Duplicate key / `409` | Check unique email, student ID, employee ID, course code, and attendance student/course/date constraints. |
| Docker service unhealthy | Run `docker compose ps` and `docker compose logs -f <service>`. Verify that Compose can build the images and that the database health check succeeds. |
| Port conflict | Frontend uses host `5173`; Compose publishes API at host `5001`. Local API defaults to `5000` and retries on the next port if occupied. Update the Vite proxy target if it moves. |

## Limitations and future improvements

Confirmed limitations in the current implementation:

- No AWS deployment resources or production deployment configuration are present.
- No root or frontend `.env.example` is supplied; the backend example does not document `VITE_API_URL` or `VITE_BACKEND_URL`.
- JWT logout does not revoke a token, and the frontend stores bearer tokens in `localStorage`.
- The demo seed resets collections and should only be used with disposable data.
- No automated database migration mechanism is present.

Possible future work includes managed secret injection, token revocation/rotation, production deployment automation, more environment-specific configuration examples, and additional API and UI test coverage.

## Contributing

1. Create a focused branch from the project’s default branch.
2. Keep frontend and backend changes within their respective directories and avoid committing `.env` files or secrets.
3. Run the relevant frontend or backend test and quality scripts before opening a pull request.
4. Describe behavior changes, configuration changes, and any required database or deployment steps in the pull request.

## License

No root `LICENSE` file was found. The frontend and backend package manifests declare `ISC` metadata, but package metadata is not a substitute for a repository license file; confirm the intended project license with the project owner.

## Project summary

Smart Campus Management System is a React/TanStack Start frontend backed by an Express REST API and MongoDB. It implements login and role-aware access to campus accounts, students, faculty, courses, attendance, announcements, and dashboard summaries. For local development, start MongoDB, run the backend from `backend/`, and run the frontend from `frontend/`; Docker Compose starts the frontend, API, and persistent MongoDB service together.
