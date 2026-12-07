$ErrorActionPreference = 'Stop'
$runtimeRoot = Join-Path (Split-Path $PSScriptRoot -Parent) '.runtime'
$runtimeDir = Join-Path $runtimeRoot 'llama-cpp-b13041'
$modelFile = Join-Path $runtimeRoot 'qwen2.5-0.5b-instruct-q4_k_m.gguf'
$serverFile = Get-ChildItem -LiteralPath $runtimeDir -Filter 'llama-server.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1
if (!$serverFile -or !(Test-Path -LiteralPath $modelFile)) { throw 'Run npm.cmd run ai:setup first.' }
& $serverFile.FullName --model $modelFile --alias proofr-local --host 127.0.0.1 --port 8081 --ctx-size 4096 --parallel 1 --threads 4 --n-predict 512 --log-disable
exit $LASTEXITCODE
