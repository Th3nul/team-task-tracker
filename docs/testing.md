# Testing and release checks

[Setup](setup.md) · [Permissions](../README.md#workspace-permissions) · [API reference](api.md)

## Coverage at commit 35e1435

| Layer | Source inventory | What it covers |
|---|---|---|
| Spring Boot | 18 Java test files | Application startup, controllers, validation, services, security and persistence |
| Angular | 27 unit spec files | Components, stores, guards, authentication and HTTP behavior |
| Playwright | 4 browser spec files | Navigation, login, homepage routing, CRUD, board movement and access control |

File counts describe the source tree. For current test totals use the test runners. The reported full backend regression passed with zero skipped tests, including 24 database cases. The local application, CRUD and role-based browser suites passed in development. The homepage tests were added afterward. An accessibility audit and a complete automated run against production remain unverified.

## Backend

In `backend` use a shell with the development variables from [setup](setup.md). The default command is `.\mvnw.cmd test`. Without `RUN_DB_INTEGRATION=true` the 24 database cases are intentionally skipped. Other Spring context tests still require working configuration.

### Include database tests

Use a dedicated disposable local PostgreSQL 17 instance. The integration test expects `task_tracker_test` and a local test role. Review [the preparation script](../backend/scripts/prepare-membership-test-db.ps1) and [the database test class](../backend/src/test/java/com/thenul/backend/integration/DatabaseIntegrationTest.java) for the fixture contract. This example assumes an already prepared container. Before running, verify that `auth.users` includes `id`, `raw_user_meta_data`, `email` and `email_confirmed_at` and that the migrations have a compatible schema.

For the existing prepared Docker fixture, run the following from `backend` in a fresh **test-only shell** with `SUPABASE_URL` set. Close it when finished. It sets the default datasource to the test database as well, so the application context test uses the same local target.

```powershell
$mapping = docker port team-task-tracker-test-db 5432/tcp
if ($LASTEXITCODE -ne 0 -or "$mapping" -notmatch '^127\.0\.0\.1:(\d+)$') {
    throw 'Expected the prepared test database on a loopback port.'
}
$env:TEST_DB_PORT = $Matches[1]
$env:DB_URL = "jdbc:postgresql://127.0.0.1:$($env:TEST_DB_PORT)/task_tracker_test"
$env:DB_USERNAME = 'test_user'
$env:DB_PASSWORD = 'local_test_password'
$env:RUN_DB_INTEGRATION = 'true'
.\mvnw.cmd test
if ($LASTEXITCODE -ne 0) { throw 'Backend tests failed.' }
```

The password above is the fixed local test fixture value. Never reuse it outside that fixture. Inspect `target/surefire-reports` for failures and skips. Tests use generated IDs and transactional rollback. Flyway schema changes may persist across runs.

## Frontend

Run from `frontend/task-tracker-ui` after `npm ci`.

```powershell
npm test -- --watch=false
npm run build -- --configuration production
npx playwright install chromium
npx playwright test --list
```

Check the production output for `dist/task-tracker-ui/browser/index.html` and review any bundle warnings.

## Browser regression

Start the local API and Angular app in separate terminals. Use two distinct verified development accounts. Confirm the local backend points to an isolated development project. The tests create, change and delete records. Keep the RBAC suite's local API restriction in place.

```powershell
$owner = Get-Credential -Message 'Owner test account'
$other = Get-Credential -Message 'Second verified test account'
if (!$owner -or !$other -or $owner.UserName -eq $other.UserName) {
    throw 'Two different accounts are required.'
}
try {
    $env:E2E_EMAIL = $owner.UserName
    $env:E2E_PASSWORD = $owner.GetNetworkCredential().Password
    $env:RBAC_OWNER_EMAIL = $env:E2E_EMAIL
    $env:RBAC_OWNER_PASSWORD = $env:E2E_PASSWORD
    $env:RBAC_USER_EMAIL = $other.UserName
    $env:RBAC_USER_PASSWORD = $other.GetNetworkCredential().Password
    npx playwright test --headed --workers=1 --reporter=list
    if ($LASTEXITCODE -ne 0) { throw 'Browser suite failed.' }
} finally {
    foreach ($key in 'E2E_EMAIL','E2E_PASSWORD','RBAC_OWNER_EMAIL','RBAC_OWNER_PASSWORD','RBAC_USER_EMAIL','RBAC_USER_PASSWORD') {
        Remove-Item "Env:$key" -ErrorAction SilentlyContinue
    }
    Remove-Variable owner, other -ErrorAction SilentlyContinue
}
```

Run in a dedicated test terminal. The cleanup clears these six process variables. A failed test may leave a temporary workspace. Verify its unique name, owner and contents against the failed run before removing it.

## Release checklist

- [ ] Verify the release commit on both hosts and confirm the API health response is `UP`.
- [ ] Open `/` in a private window. Check the login form and reload `/login`.
- [ ] Sign in and reload the dashboard. Check workspace and project data.
- [ ] Use an approved test workspace to move a card. Reload and compare the board with the task list.
- [ ] Verify logout and protected navigation. Check confirmation links with a dedicated account.
- [ ] Review database access policies, browser console errors and deployment logs without exporting secrets.
- [ ] Test keyboard navigation, focus behavior, mobile overflow and theme contrast. Record accessibility findings separately.
