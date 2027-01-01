# Dot-source this file from your PowerShell $PROFILE:
#   . "<path-to-brewjunk-skills>\cli\profile-helpers.ps1"

function agy-arch {
    $prevTitle = $Host.UI.RawUI.WindowTitle
    $tabId = [guid]::NewGuid().ToString("N")
    $modeFile = Join-Path ([System.IO.Path]::GetTempPath()) "brewjunk-mode-$tabId.txt"
    try {
        $env:BREWJUNK_ROLE      = "ARCHITECT"
        $env:BREWJUNK_TAB_ID    = $tabId
        $env:BREWJUNK_INIT_MODE = "plan"
        $Host.UI.RawUI.WindowTitle = "< ARCHITECT > $(Split-Path -Leaf (Get-Location))"
        $hasModel = $false
        foreach ($arg in $args) {
            if ([string]$arg -cmatch '^(--model(=|$)|-m(=|$))') {
                $hasModel = $true
                break
            }
        }
        if ($hasModel) {
            agy --mode=plan @args
        } else {
            agy --mode=plan --model=gemini-4-neon-high @args
        }
    } finally {
        Remove-Item Env:BREWJUNK_ROLE, Env:BREWJUNK_TAB_ID, Env:BREWJUNK_INIT_MODE -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $modeFile) {
            Remove-Item -LiteralPath $modeFile -Force -ErrorAction SilentlyContinue
        }
        $Host.UI.RawUI.WindowTitle = $prevTitle
    }
}

function agy-build {
    $prevTitle = $Host.UI.RawUI.WindowTitle
    $tabId = [guid]::NewGuid().ToString("N")
    $modeFile = Join-Path ([System.IO.Path]::GetTempPath()) "brewjunk-mode-$tabId.txt"
    try {
        $env:BREWJUNK_ROLE      = "BUILDER"
        $env:BREWJUNK_TAB_ID    = $tabId
        $env:BREWJUNK_INIT_MODE = "accept-edits"
        $Host.UI.RawUI.WindowTitle = "< BUILDER > $(Split-Path -Leaf (Get-Location))"
        $hasModel = $false
        foreach ($arg in $args) {
            if ([string]$arg -cmatch '^(--model(=|$)|-m(=|$))') {
                $hasModel = $true
                break
            }
        }
        if ($hasModel) {
            agy --mode=accept-edits @args
        } else {
            agy --mode=accept-edits --model=gemini-helium-medium @args
        }
    } finally {
        Remove-Item Env:BREWJUNK_ROLE, Env:BREWJUNK_TAB_ID, Env:BREWJUNK_INIT_MODE -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $modeFile) {
            Remove-Item -LiteralPath $modeFile -Force -ErrorAction SilentlyContinue
        }
        $Host.UI.RawUI.WindowTitle = $prevTitle
    }
}
