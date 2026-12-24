# Code0 Review & AI Development Workflow

Code0 was used as a structured review and hardening tool after building each core layer of **VendorPulse**, focusing on security, reliability, scalability, and documentation accuracy.

## Review Rounds & Outcomes

| Review Step | Area Audited | Key Findings | Action Taken |
|---|---|---|---|
| **1. Security & Auth Audit** | `server/middleware/auth.js`, `server/controllers/authController.js`, `server/routes/*` | Public `POST /api/auth/register` accepted caller-selected `role` (`CWE-269`). | Hardcoded `role: 'customer'` on public registration; added invite-code-gated `POST /api/auth/register-vendor` using `crypto.timingSafeEqual`; added string type guards. |
| **2. Order & Stock Validation** | `server/controllers/orderController.js` | Stock decrements used compensating rollback instead of multi-document transactions. | Wrapped order creation and atomic stock decrement inside a MongoDB transaction (`session.withTransaction`) with server-side `totalAmount` calculation from DB prices. |
| **3. Product & Vendor Validation** | `server/controllers/productController.js`, `server/controllers/vendorController.js` | Loose numeric checks on `price`/`stock`; coordinates lacked pre-Mongoose bounds checks; public vendor responses populated owner `name` and `email`. | Added finite non-negative checks for `price`, integer checks for `stock`, strict `[lng, lat]` bounds checks in `createVendor`, and removed owner PII population from public vendor endpoints. |
| **4. Frontend Edge-Case Review** | `client/src/pages/*`, `client/src/services/api.js`, `ProductImage.jsx` | Post-order refresh could mask order success; delete lacked pending state; no `401` interceptor; rapid search/shop switches could show stale data. | Separated post-order refresh `try/catch`, added `deletingProductId` guard, added Axios `401` response interceptor, disabled fulfillment controls during updates, and added latest-request guards on search and shop switching. |
| **5. Documentation Audit** | `README.md`, `.gitignore`, `package.json`, `server/routes/*`, `server/seed.js` | Hardcoded local Windows paths; route count said 13 instead of 15; missing prerequisites, error format, and production caveats. | Switched commands to portable relative paths, fixed route count to **15 route endpoints**, documented error format and production caveats, and added `.code0/` to `.gitignore`. |

## How Code0 Helped Improve Understanding

- **Request lifecycle clarity:** Breaking audits into focused areas made it easy to trace each request from React → Axios interceptors → Express middleware (`protect`, `requireRole`) → Controller → Mongoose → MongoDB Atlas.
- **Security awareness:** Highlighted real risks like mass-assignment role escalation (`CWE-269`), timing attacks on invite codes, and accidental PII exposure in populated responses.
- **Scalability mindset:** Surfaced transaction safety, race conditions on rapid UI updates, database indexing, pagination, and rate limiting before deployment.

## Recommended Next Steps (Post-MVP)

- Add automated integration tests (e.g., Jest/Vitest + Supertest) covering auth, ownership, stock concurrency, and order status transitions.
- Add cursor/page pagination to `GET /api/vendors`, `GET /api/products/vendor/:vendorId`, and `GET /api/orders/my`.
- Add `express-rate-limit` and `helmet` for production deployments.
