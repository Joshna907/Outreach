$ErrorActionPreference = 'Stop'
$runtimeRoot = Join-Path (Split-Path $PSScriptRoot -Parent) '.runtime'
New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null

function Get-Sha256([string]$Path) {
  $stream = [System.IO.File]::OpenRead($Path)
  $hasher = [System.Security.Cryptography.SHA256]::Create()
  try { return [System.BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-', '') }
  finally { $stream.Dispose(); $hasher.Dispose() }
}

function Get-VerifiedFile([string]$Url, [string]$Target, [string]$ExpectedHash) {
  if ((Test-Path -LiteralPath $Target) -and ((Get-Sha256 $Target) -eq $ExpectedHash)) {
    Write-Output "Already downloaded: $(Split-Path $Target -Leaf)"
    return
  }
  $partialTarget = "$Target.partial"
  if (!(Test-Path -LiteralPath $partialTarget) -or ((Get-Sha256 $partialTarget) -ne $ExpectedHash)) {
    & curl.exe --fail --location --retry 2 --connect-timeout 20 --output $partialTarget $Url
    if ($LASTEXITCODE -ne 0) { throw "Download failed: $Url" }
  }
  if ((Get-Sha256 $partialTarget) -ne $ExpectedHash) {
    throw "Checksum mismatch for $partialTarget. The file will not be used."
  }
  Move-Item -LiteralPath $partialTarget -Destination $Target -Force
}

# Official llama.cpp CPU build and official Qwen quantization, pinned and hashed.
$runtimeZip = Join-Path $runtimeRoot 'llama-b13041-bin-win-cpu-x64.zip'
Get-VerifiedFile 'https://github.com/ggml-org/llama.cpp/releases/download/b13041/llama-b13041-bin-win-cpu-x64.zip' $runtimeZip '014E9F29C16027B371C8BB6E73FEB77B55A34DB41A809ED0FEBA23D9C8699282'
$runtimeDir = Join-Path $runtimeRoot 'llama-cpp-b13041'
if (!(Test-Path -LiteralPath $runtimeDir)) {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::ExtractToDirectory($runtimeZip, $runtimeDir)
}

& node (Join-Path $PSScriptRoot 'download-model.mjs')
if ($LASTEXITCODE -ne 0) { throw 'Model download failed. Rerun setup to retry.' }
Write-Output 'Local AI setup complete. Run npm.cmd run ai:serve in a separate terminal.'
