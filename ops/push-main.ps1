$ErrorActionPreference = "Stop"
$repo = "d:\devk\개인자료\강신욱\auto-site"
$logFile = Join-Path $repo "ops\push-task.log"
$env:GIT_TERMINAL_PROMPT = "0"
$env:GCM_INTERACTIVE = "never"

Set-Location $repo
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

try {
  $ahead = (git rev-list --count origin/main..HEAD 2>&1).Trim()
  if ([int]$ahead -gt 0) {
    $output = git push origin main 2>&1 | Out-String
    Add-Content -Path $logFile -Value "[$timestamp] PUSHED ($ahead commit(s)): $($output.Trim())"
  } else {
    Add-Content -Path $logFile -Value "[$timestamp] SKIP (already up-to-date)"
  }
} catch {
  Add-Content -Path $logFile -Value "[$timestamp] ERROR: $($_.Exception.Message)"
}
