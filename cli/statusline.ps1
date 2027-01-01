$raw = [Console]::In.ReadToEnd()
$role = if ($env:BREWJUNK_ROLE) { $env:BREWJUNK_ROLE.Trim().ToUpperInvariant() } else { "" }
if ($role -ne "ARCHITECT" -and $role -ne "BUILDER") {
    exit 0
}

$state = $null
if ($raw) {
    try { $state = $raw | ConvertFrom-Json } catch {}
}

$mode = if ($state -and $state.cycle_mode) { $state.cycle_mode } else { "default" }
$folder = if ($state -and $state.cwd) { Split-Path -Leaf $state.cwd } else { "" }

if ($env:BREWJUNK_TAB_ID -and $env:BREWJUNK_TAB_ID.Trim()) {
    try {
        $modeFile = Join-Path ([System.IO.Path]::GetTempPath()) ("brewjunk-mode-" + $env:BREWJUNK_TAB_ID.Trim() + ".txt")
        [System.IO.File]::WriteAllText($modeFile, $mode)
    } catch {}
}

$esc = [char]27
$reset = "$esc[0m"
$dim = "$esc[90m"
$yellow = "$esc[1;33m"

$badge = if ($role -eq "ARCHITECT") {
    "$esc[1;36m< ARCHITECT >$reset"
} else {
    "$esc[1;32m< BUILDER >$reset"
}

$lowerMode = $mode.Trim().ToLowerInvariant()
$modeBadge = if ($role -eq "ARCHITECT") {
    if ($lowerMode -eq "plan") {
        "$dim[think]$reset"
    } else {
        "$dim[write]$reset"
    }
} else {
    if ($lowerMode -eq "accept-edits" -or $lowerMode -eq "auto") {
        "$dim[working]$reset"
    } else {
        "$yellow[! switch to working]$reset"
    }
}

Write-Output "$badge  $modeBadge  $dim$folder$reset"
