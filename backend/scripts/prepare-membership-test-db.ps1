$ErrorActionPreference = "Stop"

docker start team-task-tracker-test-db

if ($LASTEXITCODE -ne 0) {
    throw "Test database startup failed."
}

$ready = $false

for ($i = 0; $i -lt 30; $i++) {
    docker exec team-task-tracker-test-db pg_isready `
        -U test_user -d task_tracker_test

    if ($LASTEXITCODE -eq 0) {
        $ready = $true
        break
    }

    Start-Sleep -Seconds 2
}

if (-not $ready) {
    throw "Test database is not ready."
}

docker exec team-task-tracker-test-db psql `
    -U test_user `
    -d task_tracker_test `
    -v ON_ERROR_STOP=1 `
    -c "ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS email_confirmed_at timestamptz;"

if ($LASTEXITCODE -ne 0) {
    throw "Test schema preparation failed."
}

$mapping = docker port team-task-tracker-test-db 5432/tcp |
    Select-Object -First 1

if ($mapping -notmatch ':(\d+)$') {
    throw "Unable to detect database port."
}

$env:TEST_DB_PORT = $Matches[1]
$env:RUN_DB_INTEGRATION = "true"

Write-Host "Test database port: $env:TEST_DB_PORT" `
    -ForegroundColor Green