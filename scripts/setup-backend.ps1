# Creates backend virtual environment and installs requirements.txt
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $RepoRoot "backend"

Push-Location $BackendDir
try {
    if (-not (Test-Path ".venv")) {
        Write-Host "Creating Python virtual environment in backend\.venv..."
        python -m venv .venv
    }
    .\.venv\Scripts\python.exe -m pip install --upgrade pip
    .\.venv\Scripts\pip.exe install -r requirements.txt
    Write-Host "Backend setup complete."
} finally {
    Pop-Location
}
