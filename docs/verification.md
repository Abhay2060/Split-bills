# Project verification

The repository has independent frontend and backend folders. Install each project with its own lockfile from the repository root:

```powershell
npm --prefix frontend ci
npm --prefix backend ci
```

The frontend checks and build can run without MongoDB:

```powershell
Set-Location frontend
npm test
npm run build
```

Backend tests require MongoDB at `MONGODB_URI_TEST` or the local test URI configured in `backend/.env.example`:

```powershell
Set-Location backend
npm test
```

The tests cover equal expense splitting, balance conservation, expense API validation and history, settlement authorization and amount validation, partial and complete settlements, deterministic repayment suggestions, zero-sum balances, and frontend request and recovery lifecycles.

For a manual walkthrough, start both services using the commands in the root README. Sign in with a demo account, create a group with three members, add a ₹100.00 expense, then use the settlement form and repayment suggestions. The expected shares are 3,334, 3,333, and 3,333 paise.
