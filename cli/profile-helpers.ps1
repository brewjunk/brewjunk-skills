# Dot-source this file from your PowerShell $PROFILE:
#   . "<path-to-brewjunk-skills>\cli\profile-helpers.ps1"

function Invoke-BrewjunkTab {
    param(
        [Parameter(Mandatory = $true)][string]$Role,
        [Parameter(Mandatory = $true)][string]$InitMode,
        [Parameter(Mandatory = $true)][string]$DefaultModel,
        [object[]]$ForwardArgs = @()
    )
    $prevTitle = $Host.UI.RawUI.WindowTitle
    $tabId = [guid]::NewGuid().ToString("N")
    $modeFile = Join-Path ([System.IO.Path]::GetTempPath()) "brewjunk-mode-$tabId.txt"
    $hasModel = $false
    $effectiveModel = $DefaultModel
    for ($i = 0; $i -lt $ForwardArgs.Count; $i++) {
        $arg = [string]$ForwardArgs[$i]
        if ($arg -cmatch '^(--model|-m)=(.*)$') {
            $hasModel = $true
            if ($Matches[2]) {
                $effectiveModel = $Matches[2]
            }
            break
        } elseif ($arg -cmatch '^(--model|-m)$') {
            $hasModel = $true
            if (($i + 1) -lt $ForwardArgs.Count -and [string]$ForwardArgs[$i + 1]) {
                $effectiveModel = [string]$ForwardArgs[$i + 1]
            }
            break
        }
    }
    try {
        $env:BREWJUNK_ROLE      = $Role
        $env:BREWJUNK_TAB_ID    = $tabId
        $env:BREWJUNK_INIT_MODE = $InitMode
        $env:BREWJUNK_MODEL     = $effectiveModel
        $Host.UI.RawUI.WindowTitle = "< $Role > $(Split-Path -Leaf (Get-Location))"
        if ($hasModel) {
            agy "--mode=$InitMode" @ForwardArgs
        } else {
            agy "--mode=$InitMode" "--model=$DefaultModel" @ForwardArgs
        }
    } finally {
        Remove-Item Env:BREWJUNK_ROLE, Env:BREWJUNK_TAB_ID, Env:BREWJUNK_INIT_MODE, Env:BREWJUNK_MODEL -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $modeFile) {
            Remove-Item -LiteralPath $modeFile -Force -ErrorAction SilentlyContinue
        }
        $Host.UI.RawUI.WindowTitle = $prevTitle
    }
}

function agy-arch {
    Invoke-BrewjunkTab -Role "ARCHITECT" -InitMode "plan" -DefaultModel "gemini-4-neon-high" -ForwardArgs $args
}

function agy-build {
    Invoke-BrewjunkTab -Role "BUILDER" -InitMode "accept-edits" -DefaultModel "gemini-helium-medium" -ForwardArgs $args
}
