# Dot-source this file from your PowerShell $PROFILE:
#   . "<path-to-brewjunk-skills>\cli\profile-helpers.ps1"

function agy-arch {
    $env:BREWJUNK_ROLE = "ARCHITECT"
    $Host.UI.RawUI.WindowTitle = "< ARCHITECT > $(Split-Path -Leaf (Get-Location))"
    agy --mode=plan @args
}

function agy-build {
    $env:BREWJUNK_ROLE = "BUILDER"
    $Host.UI.RawUI.WindowTitle = "< BUILDER > $(Split-Path -Leaf (Get-Location))"
    agy --mode=accept-edits @args
}
