# SCRUM-12 Session Verification

## Real-API verification setup

Use only a disposable local MongoDB database named `studysync_e2e`. The
Cypress fixture task rejects non-local hosts and any other database name.
Do not point the server at Atlas or a production database for this run.

Start the backend in PowerShell:

```powershell
Set-Location "StudySync\server"
$env:MONGO_URI = "mongodb://127.0.0.1:27017/studysync_e2e"
$env:PORT = "5000"
$env:JWT_SECRET = "scrum12-e2e-only-not-production"
node server.js
```

Start the client in a second terminal with all session-related mocks disabled:

```powershell
Set-Location "StudySync\client"
$env:VITE_USE_MOCK = "false"
$env:VITE_USE_MOCK_TASKS = "false"
$env:VITE_USE_MOCK_PUBLIC = "false"
npm run dev -- --host localhost
```

Run the real-API Cypress spec in a third terminal:

```powershell
Set-Location "StudySync\client"
$env:E2E_MONGO_URI = "mongodb://127.0.0.1:27017/studysync_e2e"
npm run test:e2e -- --spec cypress/e2e/sessions.cy.js
```

For the combined SCRUM-14 run, start a second backend instance on port `5050`
against the same local database (the existing SCRUM-11 spec uses that port),
then run all Cypress specs:

```powershell
Set-Location "StudySync\server"
$env:MONGO_URI = "mongodb://127.0.0.1:27017/studysync_e2e"
$env:PORT = "5050"
$env:JWT_SECRET = "scrum12-e2e-only-not-production"
node server.js
```

```powershell
Set-Location "StudySync\client"
$env:E2E_MONGO_URI = "mongodb://127.0.0.1:27017/studysync_e2e"
npm run test:e2e
```

The Cypress task seeds disposable owner/member users and removes prior
SCRUM-12 test sessions and their tasks. Cypress recordings and screenshots are
configured under `docs/evidence/cypress/`.

## Session checklist

- [x] Confirm `GET /api/sessions` uses the real API and loads persisted sessions.
- [x] Create a session and verify its response fields and participant count.
- [x] Refresh and confirm the created session remains.
- [x] Update the title/status and confirm the change remains after refresh.
- [x] Confirm an upcoming session appears on the landing page without exposing
  participant identities or email addresses.
- [x] Sign in as a second user, join, refresh, and verify the participant count.
- [x] Confirm the non-owner has no Edit/Delete actions and receives `403` for
  an owner-only update.
- [x] Navigate to the task board as owner and member; verify the non-owner
  cannot edit tasks.
- [x] Leave the session, refresh, and verify the participant count decreases.
- [x] Delete as owner, refresh, and confirm the session is gone (`404` by ID).
- [x] Confirm empty, validation, missing-session, loading, and API error states.

## Results

- Server regression suite: 46 passed across 7 suites (including 6 Session API
  regression tests) using the disposable local `studysync_test` database.
- Frontend tests: 50 passed across 10 files with all mocks disabled.
- Frontend lint: passed.
- Production client build with all mocks disabled: passed.
- Combined Cypress run: 3 passed (2 SCRUM-11 auth tests and 1 SCRUM-12 Session
  test) against the disposable local `studysync_e2e` database. Create, read,
  update, delete, join, leave, persistence after refresh, public listing, and
  owner restrictions were exercised through the real API.
- Session screenshots:
  - [Public session on landing page](./evidence/cypress/screenshots/sessions.cy.js/scrum-12-public-session.png)
  - [Session persisted after refresh](./evidence/cypress/screenshots/sessions.cy.js/scrum-12-session-persisted-after-refresh.png)
  - [Updated session persisted](./evidence/cypress/screenshots/sessions.cy.js/scrum-12-session-update-persisted.png)
  - [Owner task board](./evidence/cypress/screenshots/sessions.cy.js/scrum-12-session-task-board.png)
  - [Non-owner task board](./evidence/cypress/screenshots/sessions.cy.js/scrum-12-non-owner-task-board.png)
- Cypress recordings:
  - [SCRUM-12 Session E2E](./evidence/cypress/videos/sessions.cy.js.mp4)
  - [Combined-run SCRUM-11 auth E2E](./evidence/cypress/videos/auth-users.cy.js.mp4)
- Reviewed PR and merge verification: pending.
