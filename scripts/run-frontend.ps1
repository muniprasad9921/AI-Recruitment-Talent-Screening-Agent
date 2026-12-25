# Starts the Next.js frontend development server
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$FrontendDir = Join-Path $RepoRoot "frontend"

Push-Location $FrontendDir
try {
    npm run dev
} finally {
    Pop-Location
}
