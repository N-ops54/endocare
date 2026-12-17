
# ============================================================
# ENDOCARE - PostgreSQL Database Setup
# File: scripts/setup-endocare-postgres.ps1
# Target: Windows Server (L2)
# ============================================================

$ErrorActionPreference = "Stop"

# ---------------- CONFIGURATION ----------------

$DB_HOST = "localhost"
$DB_PORT = "5432"

$ADMIN_USER = "postgres"

$DB_NAME = "endocare_db"
$APP_USER = "endocare_app"

$PROJECT_ROOT = Split-Path -Parent $PSScriptRoot

$SCHEMA_FILE = Join-Path $PROJECT_ROOT "server\database\schema.sql"

$ENV_FILE = Join-Path $PROJECT_ROOT ".env"

# ------------------------------------------------

function Write-Step {
    param([string]$Message)
    Write-Host "`n[INFO] $Message" -ForegroundColor Cyan
}

function Stop-Setup {
    param([string]$Message)
    Write-Host "`n[ERROR] $Message" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "       ENDOCARE POSTGRESQL SETUP"
Write-Host "============================================" -ForegroundColor Cyan

# ============================================================
# STEP 1: FIND POSTGRESQL
# ============================================================

Write-Step "Checking PostgreSQL installation..."

$PSQL = (Get-Command psql.exe -ErrorAction SilentlyContinue).Source

if (-not $PSQL) {

    $possiblePaths = @(
        "C:\Program Files\PostgreSQL\19\bin",
        "C:\Program Files\PostgreSQL\18\bin",
        "C:\Program Files\PostgreSQL\17\bin",
        "C:\Program Files\PostgreSQL\16\bin",
        "C:\Program Files\PostgreSQL\15\bin"
    )

    foreach ($path in $possiblePaths) {

        if (Test-Path "$path\psql.exe") {
            $PSQL = "$path\psql.exe"
            break
        }
    }
}

if (-not $PSQL) {
    Stop-Setup "PostgreSQL psql.exe not found. Install PostgreSQL first."
}

Write-Host "[OK] PostgreSQL found: $PSQL" -ForegroundColor Green

# ============================================================
# STEP 2: CHECK POSTGRESQL SERVICE
# ============================================================

Write-Step "Checking PostgreSQL Windows service..."

$PG_SERVICE = Get-Service |
    Where-Object {
        $_.Name -like "postgresql*"
    } |
    Select-Object -First 1

if (-not $PG_SERVICE) {
    Stop-Setup "PostgreSQL Windows service not found."
}

if ($PG_SERVICE.Status -ne "Running") {

    Start-Service -Name $PG_SERVICE.Name

    Start-Sleep -Seconds 5

    $PG_SERVICE.Refresh()
}

if ($PG_SERVICE.Status -ne "Running") {
    Stop-Setup "Could not start PostgreSQL service."
}

Write-Host "[OK] PostgreSQL service is running." -ForegroundColor Green

# ============================================================
# STEP 3: CHECK SCHEMA FILE
# ============================================================

Write-Step "Checking database schema..."

if (-not (Test-Path $SCHEMA_FILE)) {
    Stop-Setup "Schema file not found: $SCHEMA_FILE"
}

Write-Host "[OK] Schema file found." -ForegroundColor Green

# ============================================================
# STEP 4: GET ADMIN PASSWORD
# ============================================================

Write-Step "PostgreSQL administrator authentication"

$ADMIN_SECURE = Read-Host "Enter PostgreSQL admin password" -AsSecureString

$ADMIN_PASSWORD = [System.Net.NetworkCredential]::new(
    "",
    $ADMIN_SECURE
).Password

if ([string]::IsNullOrWhiteSpace($ADMIN_PASSWORD)) {
    Stop-Setup "Admin password cannot be empty."
}

# ============================================================
# STEP 5: VERIFY ADMIN CONNECTION
# ============================================================

Write-Step "Testing PostgreSQL administrator connection..."

$env:PGPASSWORD = $ADMIN_PASSWORD

try {

    & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $ADMIN_USER `
        -d postgres `
        -v ON_ERROR_STOP=1 `
        -c "SELECT current_database(), current_user;"

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "PostgreSQL admin authentication failed."
    }

}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

Write-Host "[OK] Administrator connection successful." -ForegroundColor Green

# ============================================================
# STEP 6: GET APPLICATION PASSWORD
# ============================================================

Write-Step "Configure ENDOCARE application database user..."

$APP_SECURE = Read-Host "Enter new ENDOCARE database user password" -AsSecureString

$APP_PASSWORD = [System.Net.NetworkCredential]::new(
    "",
    $APP_SECURE
).Password

if ([string]::IsNullOrWhiteSpace($APP_PASSWORD)) {
    Stop-Setup "Application password cannot be empty."
}

# ============================================================
# STEP 7: CREATE USER AND DATABASE
# ============================================================

Write-Step "Creating application user and database if required..."

$env:PGPASSWORD = $ADMIN_PASSWORD

try {

    $escapedPassword = $APP_PASSWORD.Replace("'", "''")

    $sql = @"
DO `$block`$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_roles
        WHERE rolname = '$APP_USER'
    ) THEN
        CREATE ROLE $APP_USER LOGIN;
    END IF;
END
`$block`$;

ALTER ROLE $APP_USER WITH LOGIN PASSWORD '$escapedPassword';

SELECT 'Database setup user configured';
"@

    & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $ADMIN_USER `
        -d postgres `
        -v ON_ERROR_STOP=1 `
        -c $sql

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "Application user creation failed."
    }

    $dbCheck = & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $ADMIN_USER `
        -d postgres `
        -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME';"

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "Database existence check failed."
    }

    if ($dbCheck.Trim() -ne "1") {

        & $PSQL `
            -h $DB_HOST `
            -p $DB_PORT `
            -U $ADMIN_USER `
            -d postgres `
            -v ON_ERROR_STOP=1 `
            -c "CREATE DATABASE $DB_NAME OWNER $APP_USER;"

        if ($LASTEXITCODE -ne 0) {
            Stop-Setup "Database creation failed."
        }

    }
    else {
        Write-Host "[OK] Database already exists. No recreation performed." -ForegroundColor Green
    }

}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

Write-Host "[OK] Database and application user ready." -ForegroundColor Green

# ============================================================
# STEP 8: EXECUTE SCHEMA
# ============================================================

Write-Step "Applying ENDOCARE database schema..."

$env:PGPASSWORD = $ADMIN_PASSWORD

try {

    & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $ADMIN_USER `
        -d $DB_NAME `
        -v ON_ERROR_STOP=1 `
        -f $SCHEMA_FILE

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "Schema execution failed."
    }

}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

Write-Host "[OK] Database schema applied." -ForegroundColor Green

# ============================================================
# STEP 9: GRANT APPLICATION PERMISSIONS
# ============================================================

Write-Step "Granting application database permissions..."

$env:PGPASSWORD = $ADMIN_PASSWORD

try {

    $permissions = @"
GRANT CONNECT ON DATABASE $DB_NAME TO $APP_USER;
GRANT USAGE, CREATE ON SCHEMA public TO $APP_USER;
GRANT SELECT, INSERT, UPDATE, DELETE
ON ALL TABLES IN SCHEMA public TO $APP_USER;
GRANT USAGE, SELECT, UPDATE
ON ALL SEQUENCES IN SCHEMA public TO $APP_USER;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO $APP_USER;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO $APP_USER;
"@

    & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $ADMIN_USER `
        -d $DB_NAME `
        -v ON_ERROR_STOP=1 `
        -c $permissions

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "Database permission configuration failed."
    }

}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

Write-Host "[OK] Database permissions configured." -ForegroundColor Green

# ============================================================
# STEP 10: UPDATE ENVIRONMENT FILE
# ============================================================

Write-Step "Configuring application environment..."

if (-not (Test-Path $PROJECT_ROOT)) {
    Stop-Setup "Application project directory not found."
}

if (Test-Path $ENV_FILE) {

    $backupEnv = "$ENV_FILE.backup-$(Get-Date -Format 'yyyyMMddHHmmss')"

    Copy-Item $ENV_FILE $backupEnv

    Write-Host "[OK] Existing .env backed up." -ForegroundColor Green

}

$escapedEnvPassword = [System.Uri]::EscapeDataString($APP_PASSWORD)

$databaseURL = "postgresql://${APP_USER}:${escapedEnvPassword}@${DB_HOST}:${DB_PORT}/${DB_NAME}"

$envLines = @(
    "DB_HOST=$DB_HOST"
    "DB_PORT=$DB_PORT"
    "DB_NAME=$DB_NAME"
    "DB_USER=$APP_USER"
    "DB_PASSWORD=$APP_PASSWORD"
    "DATABASE_URL=$databaseURL"
)

if (Test-Path $ENV_FILE) {

    $existing = Get-Content $ENV_FILE

    $existing = $existing | Where-Object {
        $_ -notmatch '^\s*(DB_HOST|DB_PORT|DB_NAME|DB_USER|DB_PASSWORD|DATABASE_URL)\s*='
    }

    $updated = @($existing) + @("") + $envLines

    Set-Content -Path $ENV_FILE -Value $updated -Encoding UTF8

}
else {

    Set-Content -Path $ENV_FILE -Value $envLines -Encoding UTF8

}

Write-Host "[OK] Environment configuration updated." -ForegroundColor Green

# ============================================================
# STEP 11: VERIFY APPLICATION USER CONNECTION
# ============================================================

Write-Step "Testing application database connection..."

$env:PGPASSWORD = $APP_PASSWORD

try {

    & $PSQL `
        -h $DB_HOST `
        -p $DB_PORT `
        -U $APP_USER `
        -d $DB_NAME `
        -c "SELECT current_database(), current_user, NOW();"

    if ($LASTEXITCODE -ne 0) {
        Stop-Setup "Application database connection failed."
    }

}
finally {
    Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

# ============================================================
# COMPLETED
# ============================================================

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host " ENDOCARE POSTGRESQL SETUP COMPLETED"
Write-Host "============================================" -ForegroundColor Green

Write-Host "Database : $DB_NAME"
Write-Host "User     : $APP_USER"
Write-Host "Host     : $DB_HOST"
Write-Host "Port     : $DB_PORT"
Write-Host "Schema   : $SCHEMA_FILE"
Write-Host "Config   : $ENV_FILE"

Write-Host ""
Write-Host "Next: Start the ENDOCARE backend." -ForegroundColor Cyan
