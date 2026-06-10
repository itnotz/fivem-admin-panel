# =============================================================================
# deploy.ps1 - one command to push the latest code live AND prove it's live.
#
#   Run from the repo root:  .\deploy.ps1
#
# What it does:
#   1. git pull (fast-forward) on the current branch
#   2. npm install (client) if package-lock changed
#   3. npm run build  -> stamps build-info.json + regenerates client/dist
#   4. VERIFIES the public site (https://admin.itnotz.com) is actually serving
#      the build you just made - by matching commit + asset hash.
#
# The server (scheduled task "FiveM Admin Panel") serves client/dist from disk
# on every request, so a rebuild goes live with zero downtime and no restart.
# A restart is only needed for SERVER-side (server/*.js) changes - pass
# -RestartServer (must run from an ELEVATED PowerShell for that).
# =============================================================================
param(
  [string]$Domain = "https://admin.itnotz.com",
  [int]$LocalPort = 3001,
  [switch]$RestartServer
)

$ErrorActionPreference = "Stop"
$repo = $PSScriptRoot
$client = Join-Path $repo "client"

function Step($n, $msg) { Write-Host "`n[$n] $msg" -ForegroundColor Cyan }
function Ok($msg)       { Write-Host "  OK  $msg" -ForegroundColor Green }
function Warn($msg)     { Write-Host "  !!  $msg" -ForegroundColor Yellow }
function Die($msg)      { Write-Host "  XX  $msg" -ForegroundColor Red; exit 1 }

Step 1 "Pulling latest code"
$branch = (git -C $repo rev-parse --abbrev-ref HEAD).Trim()
$lockBefore = if (Test-Path "$client\package-lock.json") { (Get-FileHash "$client\package-lock.json").Hash } else { "" }
git -C $repo pull --ff-only
if ($LASTEXITCODE -ne 0) { Die "git pull failed (not a fast-forward?). Resolve manually." }
$head = (git -C $repo rev-parse --short HEAD).Trim()
Ok "branch '$branch' now at $head"

Step 2 "Installing client deps (if changed)"
$lockAfter = if (Test-Path "$client\package-lock.json") { (Get-FileHash "$client\package-lock.json").Hash } else { "" }
if ($lockBefore -ne $lockAfter) {
  Push-Location $client; npm install; Pop-Location
  Ok "dependencies updated"
} else { Ok "lockfile unchanged - skipping install" }

Step 3 "Building client (stamps build-info.json)"
Push-Location $client; npm run build; $code = $LASTEXITCODE; Pop-Location
if ($code -ne 0) { Die "build failed - NOTHING changed on the live site (old dist still served)." }
$builtJs = (Get-ChildItem "$client\dist\assets" -Filter "index-*.js" | Select-Object -First 1).Name
Ok "built -> $builtJs"

if ($RestartServer) {
  Step "3b" "Restarting server (FiveM Admin Panel task)"
  try {
    Stop-ScheduledTask -TaskName "FiveM Admin Panel" -ErrorAction Stop
    Start-Sleep 2
    Start-ScheduledTask -TaskName "FiveM Admin Panel" -ErrorAction Stop
    Start-Sleep 4
    Ok "server restarted"
  } catch { Die "restart failed (need elevated PowerShell): $($_.Exception.Message)" }
}

Step 4 "Verifying the LIVE site serves this build"
# Local first (proves the server picked up the new dist)
try {
  $localInfo = Invoke-RestMethod "http://localhost:$LocalPort/build-info.json" -TimeoutSec 15
  if ($localInfo.commit -eq $head) { Ok "local ($LocalPort): commit $($localInfo.commit) built $($localInfo.builtAt)" }
  else { Warn "local commit $($localInfo.commit) != HEAD $head" }
} catch { Warn "couldn't read local build-info: $($_.Exception.Message)" }

# Public domain - the real test
try {
  $pubInfo = Invoke-RestMethod "$Domain/build-info.json" -TimeoutSec 25
  $html = (Invoke-WebRequest $Domain -UseBasicParsing -TimeoutSec 25).Content
  $servesAsset = $html -match [regex]::Escape($builtJs)

  Write-Host ""
  if ($pubInfo.commit -eq $head -and $servesAsset) {
    Write-Host "  ============================================" -ForegroundColor Green
    Write-Host "   LIVE and VERIFIED" -ForegroundColor Green
    Write-Host "   $Domain" -ForegroundColor Green
    Write-Host "   commit : $($pubInfo.commit)$(if($pubInfo.dirty){' (dirty)'})  branch: $($pubInfo.branch)" -ForegroundColor Green
    Write-Host "   built  : $($pubInfo.builtAt)" -ForegroundColor Green
    Write-Host "   bundle : $builtJs" -ForegroundColor Green
    Write-Host "  ============================================" -ForegroundColor Green
  } else {
    Warn "Public site is NOT yet serving this build:"
    Warn "  public commit = $($pubInfo.commit) | local HEAD = $head | bundle match = $servesAsset"
    Warn "  If this persists: Cloudflare cache, or the server needs a restart (run with -RestartServer from an elevated shell)."
  }
} catch {
  Die "couldn't reach $Domain/build-info.json - tunnel down, or this build predates build-info. Error: $($_.Exception.Message)"
}
