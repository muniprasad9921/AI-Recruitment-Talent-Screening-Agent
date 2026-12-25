# Starts PostgreSQL (pgvector) and Redis via Docker Compose
param(
    [ValidateSet("up", "down", "status", "logs")]
    [string]$Action = "up"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$ComposeFile = Join-Path $RepoRoot "infrastructure\docker-compose.yml"

switch ($Action) {
    "up"     { docker compose -f $ComposeFile up -d }
    "down"   { docker compose -f $ComposeFile down }
    "status" { docker compose -f $ComposeFile ps }
    "logs"   { docker compose -f $ComposeFile logs -f }
}
