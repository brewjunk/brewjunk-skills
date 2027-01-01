<#
.SYNOPSIS
  Installs brewjunk-skills into ~/.gemini/skills, persistent agents into ~/.gemini/config/agents,
  the live < ARCHITECT > / < BUILDER > statusline, ~/.gemini/MY_STYLE.md, and ~/.gitignore_global.
#>
param(
    [ValidateSet("Junction", "Copy")]
    [string]$Mode = "Junction",
    [switch]$CleanLegacy,
    [switch]$SkipStatusLine
)

$ErrorActionPreference = "Stop"
$repoRoot    = Split-Path -Parent $MyInvocation.MyCommand.Path
$srcSkills   = Join-Path $repoRoot "skills"
$srcAgents   = Join-Path $repoRoot "agents"
$srcCli      = Join-Path $repoRoot "cli"
$geminiDir   = Join-Path $HOME ".gemini"
$dstSkills   = Join-Path $geminiDir "skills"
$dstAgents   = Join-Path $geminiDir "config\agents"
$agyCliDir   = Join-Path $geminiDir "antigravity-cli"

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

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  >> BREWJUNK SKILLS  |  Windows Installer ($Mode)" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path $dstSkills, $dstAgents, $agyCliDir | Out-Null

# 1. Optional cleanup of replaced legacy/third-party skills
$legacy = @("architect", "clear-head-onward", "code-review", "create-job", "diagnosing-bugs", "handle-git", "handoff", "implement", "review", "ship")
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

# 2. Install all 13 skills
$skillFolders = Get-ChildItem -LiteralPath $srcSkills -Directory | Sort-Object Name
foreach ($folder in $skillFolders) {
    $target = Join-Path $dstSkills $folder.Name
    Remove-TargetSafely $target
    if ($Mode -eq "Junction") {
        New-Item -ItemType Junction -Path $target -Target $folder.FullName | Out-Null
    } else {
        Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
    }
    Write-Host "  [+] Installed skill /$($folder.Name)" -ForegroundColor Green
}

# 3. Install persistent architect & builder custom agents
$agentFolders = Get-ChildItem -LiteralPath $srcAgents -Directory | Sort-Object Name
foreach ($folder in $agentFolders) {
    $target = Join-Path $dstAgents $folder.Name
    Remove-TargetSafely $target
    if ($Mode -eq "Junction") {
        New-Item -ItemType Junction -Path $target -Target $folder.FullName | Out-Null
    } else {
        Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
    }
    Write-Host "  [+] Installed agent $($folder.Name)" -ForegroundColor Green
}

# 4. Install statusline.js, mode-gate.js & statusline.ps1, merge settings.json and hooks.json
if (-not $SkipStatusLine) {
    $statusJsDst  = Join-Path $agyCliDir "statusline.js"
    $modeGateDst  = Join-Path $agyCliDir "mode-gate.js"
    $statusPs1Dst = Join-Path $agyCliDir "statusline.ps1"

    Copy-Item -LiteralPath (Join-Path $srcCli "statusline.js")  -Destination $statusJsDst  -Force
    Copy-Item -LiteralPath (Join-Path $srcCli "mode-gate.js")  -Destination $modeGateDst  -Force
    Copy-Item -LiteralPath (Join-Path $srcCli "statusline.ps1") -Destination $statusPs1Dst -Force
    Write-Host "  [+] Installed $statusJsDst" -ForegroundColor Green
    Write-Host "  [+] Installed $modeGateDst" -ForegroundColor Green
    Write-Host "  [+] Installed $statusPs1Dst" -ForegroundColor Green

    $utf8NoBom = New-Object System.Text.UTF8Encoding $false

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
    [System.IO.File]::WriteAllText($hooksPath, ($hooksObj | ConvertTo-Json -Depth 10), $utf8NoBom)
    Write-Host "  [+] Configured brewjunk-mode-gate PreInvocation hook in $hooksPath" -ForegroundColor Green
}

# 5. Install MY_STYLE.md at ~/.gemini/MY_STYLE.md (migrate from skills\ if needed)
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

# 6. Ensure ~/.gitignore_global ignores .agent/
$globalIgnore = Join-Path $HOME ".gitignore_global"
if (-not (Test-Path -LiteralPath $globalIgnore)) {
    @("# Global BrewJunk agent scratch folder", ".agent/") | Set-Content -Path $globalIgnore -Encoding ascii
    Write-Host "  [+] Created $globalIgnore" -ForegroundColor Green
} elseif (-not (Select-String -Path $globalIgnore -Pattern '^\.agent/?$' -Quiet)) {
    Add-Content -Path $globalIgnore -Value ".agent/"
    Write-Host "  [+] Added .agent/ to $globalIgnore" -ForegroundColor Green
}

$currentExcludes = git config --global core.excludesfile 2>$null
if (-not $currentExcludes) {
    git config --global core.excludesfile $globalIgnore
    Write-Host "  [+] Configured git core.excludesfile -> $globalIgnore" -ForegroundColor Green
}

Write-Host "`nDone! $($skillFolders.Count) skills + $($agentFolders.Count) agents ready." -ForegroundColor Cyan
Write-Host "Optional: add '. `"$repoRoot\cli\profile-helpers.ps1`"' to `$PROFILE for agy-arch & agy-build." -ForegroundColor Gray