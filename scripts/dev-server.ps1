param(
  [ValidateSet('start', 'stop', 'status', 'logs')]
  [string]$Action = 'start',
  [int]$Port = 3000,
  [int]$Tail = 50
)

$ErrorActionPreference = 'Stop'
$RootDir = Split-Path -Parent $PSScriptRoot
$TmpDir  = Join-Path $RootDir '.tmp'
$PidFile = Join-Path $TmpDir 'dev-server.pid'
$OutLog  = Join-Path $TmpDir 'dev-server.log'
$ErrLog  = Join-Path $TmpDir 'dev-server.err.log'

$ModelDir = Join-Path $RootDir '.cache\transformers\Xenova\all-MiniLM-L6-v2'
$RequiredModelFiles = @(
  'config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx\model_quantized.onnx'
)

function Test-ModelCacheComplete {
  foreach ($rel in $RequiredModelFiles) {
    $full = Join-Path $ModelDir $rel
    if (-not (Test-Path $full)) {
      return $false
    }
  }
  return $true
}

function Get-RunningServerPid {
  if (Test-Path $PidFile) {
    $raw = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ($raw -match '^\d+$') {
      $proc = Get-Process -Id ([int]$raw) -ErrorAction SilentlyContinue
      if ($proc) { return [int]$raw }
    }
  }
  $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) { return [int]$conn.OwningProcess }
  return $null
}

switch ($Action) {
  'status' {
    $runningPid = Get-RunningServerPid
    $cacheOk = Test-ModelCacheComplete
    if ($runningPid) {
      Write-Output "Status: RUNNING (PID $runningPid, Port $Port)"
    } else {
      Write-Output "Status: STOPPED"
    }
    Write-Output "Model cache complete: $cacheOk"
    Write-Output "Logs: $OutLog"
  }

  'logs' {
    if (Test-Path $OutLog) {
      Write-Output "=== stdout ($OutLog) ==="
      Get-Content $OutLog -Tail $Tail
    } else {
      Write-Output "No stdout log found at $OutLog"
    }
    if (Test-Path $ErrLog) {
      Write-Output "=== stderr ($ErrLog) ==="
      Get-Content $ErrLog -Tail $Tail
    }
  }

  'stop' {
    $runningPid = Get-RunningServerPid
    if ($runningPid) {
      Stop-Process -Id $runningPid -Force -ErrorAction SilentlyContinue
      Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
      Write-Output "Stopped dev server (PID $runningPid)."
    } else {
      Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
      Write-Output "Dev server is not running."
    }
  }

  'start' {
    if (-not (Test-Path $TmpDir)) {
      New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null
    }

    $existingPid = Get-RunningServerPid
    if ($existingPid) {
      Write-Output "Dev server already running (PID $existingPid on port $Port). Skipping duplicate start."
      exit 0
    }

    $env:NODE_OPTIONS = '--use-system-ca'
    $cacheComplete = Test-ModelCacheComplete
    if ($cacheComplete) {
      $env:TRANSFORMERS_OFFLINE = '1'
      Write-Output "Model cache complete: enabling TRANSFORMERS_OFFLINE=1"
    } else {
      Remove-Item Env:TRANSFORMERS_OFFLINE -ErrorAction SilentlyContinue
      Write-Output "Model cache incomplete: allowing remote model downloads"
    }

    $cmdArgs = "/c npx next dev -p $Port > `"$OutLog`" 2> `"$ErrLog`""
    $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $cmdArgs -WorkingDirectory $RootDir -WindowStyle Hidden -PassThru
    Set-Content -Path $PidFile -Value $proc.Id

    $healthy = $false
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 1
      try {
        $resp = Invoke-RestMethod -Uri "http://localhost:$Port/api/health" -TimeoutSec 2
        if ($resp) {
          $healthy = $true
          break
        }
      } catch {
        # keep polling
      }
    }

    if ($healthy) {
      Write-Output "Dev server started (PID $($proc.Id)) and healthy at http://localhost:$Port/api/health"
    } else {
      Write-Error "Dev server failed health check within 30s. Check logs at $OutLog and $ErrLog"
      exit 1
    }
  }
}
