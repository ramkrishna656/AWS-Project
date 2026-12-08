# Legacy Monolith to Microservices Migration Guide

This guide documents data migration from the archived monolithic database (`smart_campus`) into the seven dedicated microservice databases (`smart_campus_auth`, `smart_campus_students`, `smart_campus_faculty`, `smart_campus_courses`, `smart_campus_attendance`, `smart_campus_announcements`, `smart_campus_dashboard`), plus safe rollback procedures.

---

## 1. Collection & Reference Preservation Mapping

| Legacy Collection | Target Service Database | Target Collection | Notes |
|---|---|---|---|
| `users` | `smart_campus_auth` | `users` | Preserves `_id`, `passwordHash`, `role`, `studentProfile`, `facultyProfile` |
| `students` | `smart_campus_students` | `students` | Preserves `_id`, `user`, `studentId`, `email` |
| `faculties` | `smart_campus_faculty` | `faculties` | Preserves `_id`, `user`, `employeeId`, `email` |
| `courses` | `smart_campus_courses` | `courses` | Preserves `_id`, `assignedFaculty`, `enrolledStudents[]` |
| `attendances` | `smart_campus_attendance` | `attendances` | Preserves `_id`, `student`, `course`, normalized `date` |
| `announcements` | `smart_campus_announcements` | `announcements` | Preserves `_id`, `visibility`, `isPublished`, `publishedAt` |

ObjectIds are preserved verbatim so cross-service logical references stay valid after separation.

---

## 2. Migration Scripts ([scripts/migrations/](file:///scripts/migrations/))

1. **`migrate-domain.js`**: Copies a domain collection from the source monolith database into the target microservice database, applies microservice defaults, tracks inserted IDs in a manifest, and supports `--dry-run`, `--rollback`, and strict safety guards against unintentional remote writes.
2. **`reconcile-references.js`**: Verifies document counts and cross-service reference integrity between the source and target databases.

*(Both scripts are decoupled from the archived `backend/` directory and resolve `mongoose` cleanly from the workspace.)*

---

## 3. Automated Migration Verification

Run the local in-memory migration verification suite:

```powershell
npm.cmd run test:migrations
```

Verified by [migrations.test.js](file:///tests/migrations.test.js):
- Preserves original ObjectIds, applies service defaults, reconciles record counts, and remains idempotent across re-runs.
- Rolls back only newly inserted rows cleanly and rejects remote URIs unless explicitly authorized.

---

## 4. Legacy Code Archive & Rollback

The original monolith code is preserved in [archive/legacy-backend/](file:///archive/legacy-backend/) with a formal removal checklist in [DEPRECATION.md](file:///archive/legacy-backend/DEPRECATION.md).
