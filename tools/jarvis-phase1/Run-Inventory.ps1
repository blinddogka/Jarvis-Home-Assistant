$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..\..'))
$node = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
if (-not (Test-Path -LiteralPath $node)) {
    $node = (Get-Command node -ErrorAction Stop).Source
}
$runId = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH-mm-ssZ') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$output = Join-Path $repoRoot ('exports\private\ZOLI_HOME\' + $runId)
[void](New-Item -ItemType Directory -Path $output)
$actorSid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
& icacls $output /inheritance:r /grant:r "*${actorSid}:(OI)(CI)(F)" '*S-1-5-18:(OI)(CI)(F)' '*S-1-5-32-544:(OI)(CI)(F)' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Private output ACL failed; collector not started' }
& $node (Join-Path $PSScriptRoot 'inventory.mjs') '--env=C:/ClaudeCode/HomeAssistant/.codex/ha.env' '--url=http://192.168.1.212:8123' '--config-root=C:/ClaudeCode/HomeAssistant' '--node-red-url=http://192.168.1.212:1880' "--output=$output"
if ($LASTEXITCODE -ne 0) { throw 'Inventory failed; partial output is private and must be reviewed' }
Write-Output "Private audit: $output"
