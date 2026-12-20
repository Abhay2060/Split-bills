# Split Bills API

Express and Mongoose API. Install with `npm ci`, copy `.env.example` to `.env`, configure `MONGODB_URI` and `JWT_SECRET`, then run `npm run dev` for local development or `npm start` in deployment. The service listens on `PORT` (3001 by default).

## API routes

Except for login, endpoints require `Authorization: Bearer <token>`. Amounts are integer paise.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Sign in using a seeded demo user. |
| GET | `/api/users` | List group members available for selection. |
| POST | `/api/groups` | Create a group; the signed-in user is included automatically. |
| GET | `/api/groups` | List groups the signed-in user belongs to. |
| GET | `/api/groups/:id` | Read members, balances, expenses, settlements, and repayment suggestions. |
| POST | `/api/groups/:id/expenses` | Add an equally split expense. |
| POST | `/api/groups/:id/settlements` | Record a repayment within outstanding balances. |

Demo accounts are Ava (`user-ava` / `ava-demo-2026`), Ben (`user-ben` / `ben-demo-2026`), and Chloe (`user-chloe` / `chloe-demo-2026`). The service seeds them when it starts. Tests use `MONGODB_URI_TEST` or `mongodb://127.0.0.1:27017/splitbills_test`.
