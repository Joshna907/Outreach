$ErrorActionPreference = 'Stop'
$cloudflared = Join-Path (Split-Path $PSScriptRoot -Parent) '.runtime/cloudflared-2026.12.0.exe'
if (!(Test-Path -LiteralPath $cloudflared)) { throw 'Run npm.cmd run security:setup first.' }
try { $health = Invoke-RestMethod -Uri 'http://127.0.0.1:3001/health' -TimeoutSec 5 }
catch { throw 'Start the app first: npm.cmd run build, then npm.cmd start.' }
if ($health.status -ne 'ok') { throw 'The local app is not ready.' }
Write-Host 'Temporary public preview. Keep this process, the app and AI server running, and keep the computer awake. Restarting creates a different URL.'
& $cloudflared tunnel --url http://127.0.0.1:3001 --protocol http2 --no-autoupdate
exit $LASTEXITCODE
