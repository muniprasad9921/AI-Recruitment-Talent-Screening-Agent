# Starts the FastAPI backend development server
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"

Push-Location $BackendDir
try {
    .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
} finally {
    Pop-Location
}
