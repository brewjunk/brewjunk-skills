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

$model = ""
if ($state) {
    if ($state.model -is [string] -and $state.model.Trim()) {
        $model = $state.model.Trim()
    } elseif ($state.model) {
        if ($state.model.display_name -and "$($state.model.display_name)".Trim()) {
            $model = "$($state.model.display_name)".Trim()
        } elseif ($state.model.id -and "$($state.model.id)".Trim()) {
            $model = "$($state.model.id)".Trim()
        }
    }
    if (-not $model -and $state.model_name -and "$($state.model_name)".Trim()) {
        $model = "$($state.model_name)".Trim()
    }
    if (-not $model -and $state.model_id -and "$($state.model_id)".Trim()) {
        $model = "$($state.model_id)".Trim()
    }
    if (-not $model -and $state.thinking_level -and "$($state.thinking_level)".Trim()) {
        $model = "$($state.thinking_level)".Trim()
    }
}
if (-not $model -and $env:BREWJUNK_MODEL -and $env:BREWJUNK_MODEL.Trim()) {
    $model = $env:BREWJUNK_MODEL.Trim()
}

if ($env:BREWJUNK_TAB_ID -and $env:BREWJUNK_TAB_ID.Trim()) {
    try {
        $modeFile = Join-Path ([System.IO.Path]::GetTempPath()) ("brewjunk-mode-" + $env:BREWJUNK_TAB_ID.Trim() + ".txt")
        [System.IO.File]::WriteAllText($modeFile, ($mode + "`n" + $model))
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
