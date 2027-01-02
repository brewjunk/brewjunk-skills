# Dot-source this file from your PowerShell $PROFILE:
#   . "<path-to-brewjunk-skills>\cli\profile-helpers.ps1"

function Invoke-BrewjunkTab {
    param(
        [Parameter(Mandatory = $true)][string]$Role,
        [Parameter(Mandatory = $true)][string]$AgentName,
        [Parameter(Mandatory = $true)][string]$InitMode,
        [Parameter(Mandatory = $true)][string]$DefaultModel,
        [object[]]$ForwardArgs = @()
    )
    $prevTitle = $Host.UI.RawUI.WindowTitle
    $tabId = [guid]::NewGuid().ToString("N")
    $tmpDir = [System.IO.Path]::GetTempPath()
    $modeFile = Join-Path $tmpDir "brewjunk-mode-$tabId.txt"
    $modeTmpGlob = Join-Path $tmpDir "brewjunk-mode-$tabId.tmp.*"
    $timerFile = Join-Path $tmpDir "brewjunk-timer-$tabId.json"
    $timerTmpGlob = Join-Path $tmpDir "brewjunk-timer-$tabId.tmp.*"
    $cutoff = (Get-Date).AddHours(-24)
    Get-ChildItem -Path $tmpDir -Filter 'brewjunk-mode-*' -File -ErrorAction SilentlyContinue |
        Where-Object { ($_.Name -like 'brewjunk-mode-*.txt' -or $_.Name -like 'brewjunk-mode-*.tmp.*') -and $_.LastWriteTime -lt $cutoff } |
        Remove-Item -Force -ErrorAction SilentlyContinue
    Get-ChildItem -Path $tmpDir -Filter 'brewjunk-timer-*' -File -ErrorAction SilentlyContinue |
        Where-Object { ($_.Name -like 'brewjunk-timer-*.json' -or $_.Name -like 'brewjunk-timer-*.tmp.*') -and $_.LastWriteTime -lt $cutoff } |
        Remove-Item -Force -ErrorAction SilentlyContinue
    $hasModel = $false
    $hasAgent = $false
    $hasMode = $false
    $effectiveModel = $DefaultModel
    $effectiveMode = $InitMode
    for ($i = 0; $i -lt $ForwardArgs.Count; $i++) {
        $arg = [string]$ForwardArgs[$i]
        if (-not $hasModel -and $arg -cmatch '^(--model|-m)=(.*)$') {
            $hasModel = $true
            if ($Matches[2]) {
                $effectiveModel = $Matches[2]
            }
        } elseif (-not $hasModel -and $arg -cmatch '^(--model|-m)$') {
            $hasModel = $true
            if (($i + 1) -lt $ForwardArgs.Count -and [string]$ForwardArgs[$i + 1]) {
                $effectiveModel = [string]$ForwardArgs[$i + 1]
                $i++
            }
        } elseif (-not $hasAgent -and $arg -cmatch '^--agent=(.*)$') {
            $hasAgent = $true
        } elseif (-not $hasAgent -and $arg -cmatch '^--agent$') {
            $hasAgent = $true
            if (($i + 1) -lt $ForwardArgs.Count) {
                $i++
            }
        } elseif (-not $hasMode -and $arg -cmatch '^--mode=(.*)$') {
            $hasMode = $true
            if ($Matches[1]) {
                $effectiveMode = $Matches[1]
            }
        } elseif (-not $hasMode -and $arg -cmatch '^--mode$') {
            $hasMode = $true
            if (($i + 1) -lt $ForwardArgs.Count -and [string]$ForwardArgs[$i + 1]) {
                $effectiveMode = [string]$ForwardArgs[$i + 1]
                $i++
            }
        }
    }
    $launchArgs = @()
    if (-not $hasMode) {
        $launchArgs += "--mode=$InitMode"
    }
    if (-not $hasAgent) {
        $launchArgs += "--agent=$AgentName"
    }
    if (-not $hasModel) {
        $launchArgs += "--model=$DefaultModel"
    }
    try {
        $env:BREWJUNK_ROLE      = $Role
        $env:BREWJUNK_TAB_ID    = $tabId
        $env:BREWJUNK_INIT_MODE = $effectiveMode
        $env:BREWJUNK_MODEL     = $effectiveModel
        $Host.UI.RawUI.WindowTitle = "< $Role > $(Split-Path -Leaf (Get-Location))"
        agy @launchArgs @ForwardArgs
    } finally {
        Remove-Item Env:BREWJUNK_ROLE, Env:BREWJUNK_TAB_ID, Env:BREWJUNK_INIT_MODE, Env:BREWJUNK_MODEL -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $modeFile) {
            Remove-Item -LiteralPath $modeFile -Force -ErrorAction SilentlyContinue
        }
        Remove-Item -Path $modeTmpGlob -Force -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $timerFile) {
            Remove-Item -LiteralPath $timerFile -Force -ErrorAction SilentlyContinue
        }
        Remove-Item -Path $timerTmpGlob -Force -ErrorAction SilentlyContinue
        $Host.UI.RawUI.WindowTitle = $prevTitle
    }
}

function agy-arch {
    Invoke-BrewjunkTab -Role "ARCHITECT" -AgentName "architect" -InitMode "plan" -DefaultModel "gemini-4-neon-high" -ForwardArgs $args
}

function agy-build {
    Invoke-BrewjunkTab -Role "BUILDER" -AgentName "builder" -InitMode "accept-edits" -DefaultModel "gemini-helium-medium" -ForwardArgs $args
}
