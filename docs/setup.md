# Local setup and deployment

[Overview](../README.md) · [Testing](testing.md) · [API](api.md)

## 1. Prepare a development environment

Use PowerShell, Git, JDK 21, Node.js 24.15.x or a later compatible Node 24 release, and npm 11. The repository includes the Maven wrapper. Docker is optional for normal development.

```powershell
git clone https://github.com/Th3nul/team-task-tracker.git
Set-Location team-task-tracker
java -version
node --version
npm --version
```

Use a separate Supabase project for development. The database must have Supabase Auth's `auth.users` table. The migration account must be able to create tables, functions and the profile trigger. A blank PostgreSQL database alone lacks the Auth schema.

Start with a clean application schema. Review the [Flyway scripts](../backend/src/main/resources/db/migration/) before first startup. With local baseline-on-migrate enabled, an existing nonempty schema without migration history can be marked at version 1 and skip V1. Verify the schema and migration history before reusing an existing database. Register test users after migrations create the profile trigger.

## 2. Start the backend

Create a local `.env` at the repository root with one entry per key. Substitute your own development values. Keep it out of Git. For a session pooler, use the exact host, port and username from your project's database connection details.

```dotenv
DB_URL=jdbc:postgresql://HOST:5432/postgres?sslmode=require
DB_USERNAME=YOUR_DATABASE_USERNAME
DB_PASSWORD=YOUR_DATABASE_PASSWORD
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
FRONTEND_URL=http://localhost:4200
```

The following loader expects single-line, unquoted values with no spaces around the first equals sign. It ignores comments and other keys. Run from the repository root in the same PowerShell session as Maven.

```powershell
$keys = 'DB_URL','DB_USERNAME','DB_PASSWORD','SUPABASE_URL','FRONTEND_URL'
$lines = Get-Content -LiteralPath .env -ErrorAction Stop
foreach ($key in $keys) {
    $entries = @($lines | Where-Object { $_.StartsWith("$key=") })
    if ($entries.Count -ne 1) { throw "Expected one entry for $key" }
    $value = ($entries[0] -split '=', 2)[1]
    if ([string]::IsNullOrWhiteSpace($value)) { throw "Empty $key" }
    [Environment]::SetEnvironmentVariable($key, $value, 'Process')
}
Set-Location backend
.\mvnw.cmd spring-boot:run
```

In a second terminal, run `Invoke-RestMethod http://localhost:8081/actuator/health`. Wait for `status` to be `UP`. If the server cannot resolve a placeholder, check the variable name and restart Maven from the configured session.

## 3. Start Angular

From the repository root open `frontend/task-tracker-ui/src/environments/environment.ts`. Set `apiBaseUrl` to `http://localhost:8081/api/v1`. Use the same project URL as the backend for `supabaseUrl` and that project's browser publishable key for `supabasePublishableKey`. Use an ES256 signing configuration compatible with the backend. Keep the Supabase URL free of a trailing slash.

Both environment files are tracked. Every value bundled into the browser is public. Never put database credentials, secret keys or service-role keys in these files. Review local changes before staging them.

```powershell
Set-Location frontend/task-tracker-ui
npm ci
npm start
```

Open [localhost:4200](http://localhost:4200/). Sign in with a verified development account. If testing email confirmations, allow the local redirect URL in the development Supabase project.

## 4. Build and deploy

| Component | Working directory | Configuration |
|---|---|---|
| Render | `backend` | Docker runtime, `./Dockerfile`, context `.`, health check `/actuator/health` |
| Vercel | `frontend/task-tracker-ui` | Angular, `npm ci`, `npm run build`, output `dist/task-tracker-ui/browser` |
| Supabase | Project settings | Auth URL configuration, PostgreSQL access and signing keys |

The Docker image packages the JAR with Maven and runs Java 21 as `spring`. It selects the `prod` profile. Configure the five backend variables above in Render with production values. The production profile uses `PORT`, disables SQL logging and disables automatic Flyway baselining. Check migration history before pointing it at an existing schema.

Set Render's `FRONTEND_URL` to the exact HTTPS frontend origin without a trailing slash. The CORS configuration accepts a single origin. Change this value and redeploy when the production domain changes.

The production Angular build uses `environment.prod.ts`. Check its API URL ends in `/api/v1` and matches the deployed backend. Set the production Supabase Site URL to the frontend URL and allow exact callback paths used by the app. Rebuild the frontend after changing compile-time settings. The Vercel rewrite serves Angular on deep links.

### Current deployment

- Frontend origin — `https://team-task-tracker-flax-rho.vercel.app`
- Backend origin — `https://team-task-tracker-backend-1k5l.onrender.com`

After deployment, follow the [release checklist](testing.md#release-checklist).
