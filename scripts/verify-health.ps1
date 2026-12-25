# Smoke-checks backend liveness/readiness and frontend availability
param(
    [string]$ApiBase = "http://localhost:8000/api/v1",
    [string]$WebBase = "http://localhost:3000"
)

Write-Host "Checking Backend Liveness: $ApiBase/health/live"
try {
    $live = Invoke-RestMethod -Uri "$ApiBase/health/live" -TimeoutSec 5
    Write-Host "  OK:" ($live | ConvertTo-Json -Compress)
} catch {
    Write-Host "  FAIL:" $_.Exception.Message
}

Write-Host "Checking Backend Readiness: $ApiBase/health/ready"
try {
    $ready = Invoke-RestMethod -Uri "$ApiBase/health/ready" -TimeoutSec 5
    Write-Host "  OK:" ($ready | ConvertTo-Json -Compress)
} catch {
    Write-Host "  WARN/DEGRADED:" $_.Exception.Message
}

Write-Host "Checking Frontend: $WebBase"
try {
    $web = Invoke-WebRequest -Uri $WebBase -TimeoutSec 5 -UseBasicParsing
    Write-Host "  OK: HTTP $($web.StatusCode)"
} catch {
    Write-Host "  FAIL:" $_.Exception.Message
}
