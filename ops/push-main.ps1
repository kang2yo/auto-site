$ErrorActionPreference = "Continue"
$repo = "d:\devk\개인자료\강신욱\auto-site"
$logFile = Join-Path $repo "ops\push-task.log"
$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "never"

Set-Location $repo
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

$aheadRaw = (& git rev-list --count origin/main..HEAD 2>&1 | Out-String).Trim()
$ahead = 0
[void][int]::TryParse($aheadRaw, [ref]$ahead)

if ($ahead -gt 0) {
  $output = (& git push origin main 2>&1 | Out-String).Trim()
  if ($LASTEXITCODE -eq 0) {
    Add-Content -Path $logFile -Value "[$timestamp] PUSHED ($ahead commit(s)): $output"
  } else {
    Add-Content -Path $logFile -Value "[$timestamp] ERROR (exit $LASTEXITCODE): $output"
  }
} else {
  Add-Content -Path $logFile -Value "[$timestamp] SKIP (already up-to-date)"
}
