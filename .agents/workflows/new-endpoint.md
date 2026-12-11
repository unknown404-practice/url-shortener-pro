---
description: Create a new backend API endpoint following strict layered architecture.
---
# /new-endpoint
Create a new backend API endpoint following strict layered architecture.

## Steps
1. Define Zod request validation schema in `backend/src/validators/`.
2. Add Mongoose query methods in `backend/src/dao/`.
3. Implement pure business logic (no `req`/`res`) in `backend/src/services/`.
4. Create `wrapAsync`-wrapped controller in `backend/src/controllers/`.
5. Register route + middleware in `backend/src/routes/` and mount in `backend/src/app.js`.
6. Write Vitest + Supertest integration tests (happy path + validation error + auth/conflict edge cases) in `backend/tests/`.
7. Run `npm test` in `backend/` and fix any failures before finishing.
