<#
.SYNOPSIS
  Installs brewjunk-skills into ~/.gemini/skills, persistent agents into ~/.gemini/config/agents,
  the live < ARCHITECT > / < BUILDER > statusline, ~/.gemini/MY_STYLE.md, and ~/.gitignore_global.
#>
param(
    [ValidateSet("Junction", "Copy")]
    [string]$Mode = "Junction",
    [switch]$CleanLegacy,
    [switch]$SkipStatusLine,
    [switch]$SkipProfile,
    [string]$ProfilePath = ""
)

$ErrorActionPreference = "Stop"
$repoRoot    = (Resolve-Path -LiteralPath (Split-Path -Parent $MyInvocation.MyCommand.Path)).Path
$srcSkills   = Join-Path $repoRoot "skills"
$srcAgents   = Join-Path $repoRoot "agents"
$srcCli      = Join-Path $repoRoot "cli"
$geminiDir   = Join-Path $HOME ".gemini"
$dstSkills   = Join-Path $geminiDir "skills"
$dstAgents   = Join-Path $geminiDir "config\agents"
$agyCliDir   = Join-Path $geminiDir "antigravity-cli"
$utf8NoBom   = New-Object System.Text.UTF8Encoding $false

# Safely removes a directory, file, symlink, or NTFS junction in PowerShell 5.1 & 7
# without ever recursing into a junction's target folder.
function Remove-TargetSafely {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return }
    $item = Get-Item -LiteralPath $Path -Force
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        if ($item.PSIsContainer) { [IO.Directory]::Delete($Path) }
        else { [IO.File]::Delete($Path) }
    } else {
        Remove-Item -LiteralPath $Path -Recurse -Force
    }
}

function Install-DirectorySet {
    param(
        [string]$SourceDir,
        [string]$DestDir,
        [string]$Label,
        [string]$InstallMode
    )
    $folders = @(Get-ChildItem -LiteralPath $SourceDir -Directory | Sort-Object Name)
    foreach ($folder in $folders) {
        $target = Join-Path $DestDir $folder.Name
        Remove-TargetSafely $target
        if ($InstallMode -eq "Junction") {
            New-Item -ItemType Junction -Path $target -Target $folder.FullName | Out-Null
        } else {
            Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
        }
        Write-Host "  [+] Installed $Label$($folder.Name)" -ForegroundColor Green
    }
    return $folders.Count
}

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  >> BREWJUNK SKILLS  |  Windows Installer ($Mode)" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path $dstSkills, $dstAgents, $agyCliDir | Out-Null

$legacy = @("architect", "clear-head-onward", "code-review", "create-job", "diagnosing-bugs", "handle-git", "handoff", "implement", "review", "security", "ship", "tdd")
$foundLegacy = $legacy | Where-Object { Test-Path -LiteralPath (Join-Path $dstSkills $_) }
if ($foundLegacy) {
    if ($CleanLegacy) {
        foreach ($name in $foundLegacy) {
            Remove-TargetSafely (Join-Path $dstSkills $name)
            Write-Host "  [-] Removed legacy skill: $name" -ForegroundColor Yellow
        }
    } else {
        Write-Host "  [!] Legacy skills detected: $($foundLegacy -join ', ')" -ForegroundColor Yellow
        Write-Host "      Re-run with -CleanLegacy to remove them." -ForegroundColor DarkYellow
    }
}

$strayReadme = Join-Path $dstSkills "README.md"
if ($CleanLegacy -and (Test-Path -LiteralPath $strayReadme)) {
    Remove-Item -LiteralPath $strayReadme -Force
    Write-Host "  [-] Removed stray skills\README.md" -ForegroundColor Yellow
}

$skillCount = Install-DirectorySet -SourceDir $srcSkills -DestDir $dstSkills -Label "skill /" -InstallMode $Mode
$agentCount = Install-DirectorySet -SourceDir $srcAgents -DestDir $dstAgents -Label "agent " -InstallMode $Mode

$brewjunkCliDir = Join-Path $agyCliDir "brewjunk"
Remove-TargetSafely $brewjunkCliDir
if ($Mode -eq "Junction") {
    New-Item -ItemType Junction -Path $brewjunkCliDir -Target $srcCli | Out-Null
} else {
    Copy-Item -LiteralPath $srcCli -Destination $brewjunkCliDir -Recurse -Force
}
Write-Host "  [+] Installed cli/ -> $brewjunkCliDir ($Mode)" -ForegroundColor Green

foreach ($legacyFile in @("statusline.js", "mode-gate.js", "statusline.ps1", "statusline.sh")) {
    $legacyPath = Join-Path $agyCliDir $legacyFile
    if (Test-Path -LiteralPath $legacyPath) {
        Remove-TargetSafely $legacyPath
        Write-Host "  [-] Removed legacy flat file: $legacyPath" -ForegroundColor Yellow
    }
}

if (-not $SkipStatusLine) {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Write-Host "  [!] Warning: node not found on PATH; statusline.js and mode-gate.js require Node.js at runtime." -ForegroundColor Yellow
    }

    $statusJsDst  = Join-Path $brewjunkCliDir "statusline.js"
    $modeGateDst  = Join-Path $brewjunkCliDir "mode-gate.js"
    $toolGateDst  = Join-Path $brewjunkCliDir "tool-gate.js"

    $settingsPath = Join-Path $agyCliDir "settings.json"
    $settingsObj = [ordered]@{}
    if (Test-Path -LiteralPath $settingsPath) {
        Copy-Item -LiteralPath $settingsPath -Destination "$settingsPath.bak" -Force
        $rawJson = [System.IO.File]::ReadAllText($settingsPath)
        if ($rawJson.Trim()) {
            $parsed = $rawJson | ConvertFrom-Json
            foreach ($prop in $parsed.PSObject.Properties) {
                $settingsObj[$prop.Name] = $prop.Value
            }
        }
    }
    $settingsObj["statusLine"] = [ordered]@{
        type               = "command"
        command            = "node `"$statusJsDst`""
        enabled            = $true
        stack_with_default = $true
    }
    [System.IO.File]::WriteAllText($settingsPath, ($settingsObj | ConvertTo-Json -Depth 10), $utf8NoBom)
    Write-Host "  [+] Configured Node statusLine in $settingsPath (backup: settings.json.bak)" -ForegroundColor Green

    $configDir = Join-Path $geminiDir "config"
    New-Item -ItemType Directory -Force -Path $configDir | Out-Null
    $hooksPath = Join-Path $configDir "hooks.json"
    $hooksObj = [ordered]@{}
    if (Test-Path -LiteralPath $hooksPath) {
        Copy-Item -LiteralPath $hooksPath -Destination "$hooksPath.bak" -Force
        $rawHooks = [System.IO.File]::ReadAllText($hooksPath)
        if ($rawHooks.Trim()) {
            $parsedHooks = $rawHooks | ConvertFrom-Json
            foreach ($prop in $parsedHooks.PSObject.Properties) {
                $hooksObj[$prop.Name] = $prop.Value
            }
        }
    }
    $preInvList = New-Object System.Collections.ArrayList
    [void]$preInvList.Add([ordered]@{
        type    = "command"
        command = "node `"$modeGateDst`""
        timeout = 5
    })
    $hooksObj["brewjunk-mode-gate"] = [ordered]@{
        PreInvocation = $preInvList
    }
    $preToolHookList = New-Object System.Collections.ArrayList
    [void]$preToolHookList.Add([ordered]@{
        type    = "command"
        command = "node `"$toolGateDst`""
        timeout = 5
    })
    $preToolList = New-Object System.Collections.ArrayList
    [void]$preToolList.Add([ordered]@{
        matcher = "write_file|edit_file|run_command"
        hooks   = $preToolHookList
    })
    $hooksObj["brewjunk-tool-gate"] = [ordered]@{
        PreToolUse = $preToolList
    }
    [System.IO.File]::WriteAllText($hooksPath, ($hooksObj | ConvertTo-Json -Depth 10), $utf8NoBom)
    Write-Host "  [+] Configured brewjunk-mode-gate PreInvocation hook in $hooksPath" -ForegroundColor Green
    Write-Host "  [+] Configured brewjunk-tool-gate PreToolUse hook in $hooksPath" -ForegroundColor Green
}

$styleDst = Join-Path $geminiDir "MY_STYLE.md"
$oldStyle = Join-Path $dstSkills "MY_STYLE.md"
if (-not (Test-Path -LiteralPath $styleDst)) {
    if (Test-Path -LiteralPath $oldStyle) {
        Move-Item -LiteralPath $oldStyle -Destination $styleDst
        Write-Host "  [+] Migrated MY_STYLE.md -> $styleDst" -ForegroundColor Green
    } else {
        Copy-Item -LiteralPath (Join-Path $repoRoot "MY_STYLE.example.md") -Destination $styleDst
        Write-Host "  [+] Created $styleDst" -ForegroundColor Green
    }
} else {
    Write-Host "  [=] Preserved existing $styleDst" -ForegroundColor Gray
}

$hasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)
$currentExcludes = ""
if ($hasGit) {
    $currentExcludes = (git config --global core.excludesfile 2>$null | Out-String).Trim()
}
if ($currentExcludes) {
    if ($currentExcludes -match '^~[/\\](.*)$') {
        $globalIgnore = Join-Path $HOME $Matches[1]
    } elseif ($currentExcludes -eq '~') {
        $globalIgnore = $HOME
    } else {
        $globalIgnore = $currentExcludes
    }
} else {
    $globalIgnore = Join-Path $HOME ".gitignore_global"
}

$ignoreParent = Split-Path -Parent $globalIgnore
if ($ignoreParent -and -not (Test-Path -LiteralPath $ignoreParent)) {
    New-Item -ItemType Directory -Force -Path $ignoreParent | Out-Null
}

if (-not (Test-Path -LiteralPath $globalIgnore)) {
    [System.IO.File]::WriteAllText($globalIgnore, "# Global BrewJunk agent scratch folder`r`n.agent/`r`n", $utf8NoBom)
    Write-Host "  [+] Created $globalIgnore" -ForegroundColor Green
} else {
    $existingLines = [System.IO.File]::ReadAllLines($globalIgnore)
    $hasAgentIgnore = $existingLines | Where-Object { $_.Trim() -match '^\.agent/?$' }
    if (-not $hasAgentIgnore) {
        $existingText = [System.IO.File]::ReadAllText($globalIgnore)
        $prefix = if ($existingText.Length -gt 0 -and -not $existingText.EndsWith("`n")) { "`r`n" } else { "" }
        [System.IO.File]::AppendAllText($globalIgnore, "$prefix.agent/`r`n", $utf8NoBom)
        Write-Host "  [+] Added .agent/ to $globalIgnore" -ForegroundColor Green
    } else {
        Write-Host "  [=] .agent/ already ignored in $globalIgnore" -ForegroundColor Gray
    }
}

if (-not $currentExcludes -and $hasGit) {
    git config --global core.excludesfile $globalIgnore
    Write-Host "  [+] Configured git core.excludesfile -> $globalIgnore" -ForegroundColor Green
}

if (-not $SkipProfile) {
    $profileHelpersPath = Join-Path $srcCli "profile-helpers.ps1"
    $dotSourceLine = ". `"$profileHelpersPath`""
    $targetProfile = if ($ProfilePath) { $ProfilePath } elseif ($PROFILE) { $PROFILE } else { Join-Path $HOME "Documents\WindowsPowerShell\Microsoft.PowerShell_profile.ps1" }
    $profileDir = Split-Path -Parent $targetProfile
    if ($profileDir -and -not (Test-Path -LiteralPath $profileDir)) {
        New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
    }
    if (-not (Test-Path -LiteralPath $targetProfile)) {
        [System.IO.File]::WriteAllText($targetProfile, "# BrewJunk Skills (agy-arch / agy-build)`r`n$dotSourceLine`r`n", $utf8NoBom)
        Write-Host "  [+] Created $targetProfile with BrewJunk helpers" -ForegroundColor Green
    } else {
        $profileContent = [System.IO.File]::ReadAllText($targetProfile)
        if ($profileContent -notmatch 'profile-helpers\.ps1') {
            $prefix = if ($profileContent.Length -gt 0 -and -not $profileContent.EndsWith("`n")) { "`r`n" } else { "" }
            [System.IO.File]::AppendAllText($targetProfile, "$prefix`r`n# BrewJunk Skills (agy-arch / agy-build)`r`n$dotSourceLine`r`n", $utf8NoBom)
            Write-Host "  [+] Wired BrewJunk helpers into $targetProfile" -ForegroundColor Green
        } else {
            Write-Host "  [=] BrewJunk helpers already wired in $targetProfile" -ForegroundColor Gray
        }
    }
}

Write-Host "`nDone! $skillCount skills + $agentCount agents ready." -ForegroundColor Cyan
if (-not $SkipProfile) {
    Write-Host "Reload your profile to enable agy-arch & agy-build:" -ForegroundColor Gray
    Write-Host "  . `$PROFILE" -ForegroundColor White
}
