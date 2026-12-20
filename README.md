# Split Bills

This MERN app has two independent JavaScript projects:

- [`frontend/`](frontend/) is the React and Vite client.
- [`backend/`](backend/) is the Express and Mongoose API.

Each project has its own `package.json`, lockfile, and `node_modules`. Install and deploy them independently.

## Local development

Requirements: Node.js 20.19+ (or a current supported Node release), npm, and MongoDB.

Install the two projects from the repository root:

```powershell
npm ci --prefix frontend
npm ci --prefix backend
Copy-Item backend/.env.example backend/.env
```

Set `MONGODB_URI` and a `JWT_SECRET` of at least 32 bytes in `backend/.env`. Start the API and frontend in separate terminals:

```powershell
Set-Location backend
npm run dev
```

```powershell
Set-Location frontend
npm run dev
```

Vite proxies `/api` to `http://localhost:3001` during development. The API seeds three demo users: Ava (`user-ava` / `ava-demo-2026`), Ben (`user-ben` / `ben-demo-2026`), and Chloe (`user-chloe` / `chloe-demo-2026`).

## Separate deployment

### Frontend

Deploy `frontend/` as a static Vite site. Run `npm ci` and `npm run build` in that folder; the output directory is `dist`. Set `VITE_API_URL` to the deployed API base URL including `/api`, such as `https://your-api.example.com/api`.

### Backend

Deploy `backend/` as a Node service. Run `npm ci` and `npm start` in that folder. Configure `MONGODB_URI`, `JWT_SECRET` (at least 32 bytes), and optionally `PORT` in the platform environment. MongoDB data persists across API restarts.

## Tests

Run `npm test` from `frontend/` for frontend tests. Run `npm test` from `backend/` for API and domain tests; MongoDB must be available at `MONGODB_URI_TEST` or the local default in `backend/.env.example`. Build the client with `npm run build` from `frontend/`.

API routes are documented in [backend/README.md](backend/README.md).
