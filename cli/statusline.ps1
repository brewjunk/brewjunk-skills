$raw = [Console]::In.ReadToEnd()
$state = $null
if ($raw) {
    try { $state = $raw | ConvertFrom-Json } catch {}
}

$mode = if ($state -and $state.cycle_mode) { $state.cycle_mode } else { "default" }
$folder = if ($state -and $state.cwd) { Split-Path -Leaf $state.cwd } else { "" }

# Priority 1: Explicit tab role ($env:BREWJUNK_ROLE)
# Priority 2: Live Shift+Tab execution mode (plan -> ARCHITECT, accept-edits/auto -> BUILDER)
$role = $env:BREWJUNK_ROLE
if (-not $role) {
    if ($mode -eq "plan") { $role = "ARCHITECT" }
    elseif ($mode -in @("accept-edits", "auto")) { $role = "BUILDER" }
    else { $role = "DEFAULT" }
}

$esc = [char]27
$reset = "$esc[0m"
$dim = "$esc[90m"

switch ($role.ToUpper()) {
    "ARCHITECT" { $badge = "$esc[1;36m< ARCHITECT >$reset" }
    "BUILDER"   { $badge = "$esc[1;32m< BUILDER >$reset" }
    default     { $badge = "$esc[1;33m< $role >$reset" }
}

Write-Output "$badge  $dim[$mode]  $folder$reset"
