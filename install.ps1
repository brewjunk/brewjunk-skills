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
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return }
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        if ($item.PSIsContainer) { [IO.Directory]::Delete($Path) }
        else { [IO.File]::Delete($Path) }
    } else {
        Remove-Item -LiteralPath $Path -Recurse -Force
    }
}

function Backup-UnmanagedDir {
    param(
        [string]$Path,
        [string]$Label
    )
    $item = Get-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
    if (-not $item) { return $false }
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { return $false }
    if (-not $item.PSIsContainer) { return $false }
    $marker = Join-Path $Path ".brewjunk-managed"
    if (Test-Path -LiteralPath $marker) { return $false }
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $parent = Split-Path -Parent $Path
    $leaf = Split-Path -Leaf $Path
    $bakName = "$leaf.bak-$stamp"
    $bakPath = Join-Path $parent $bakName
    $suffix = 2
    while (Get-Item -LiteralPath $bakPath -Force -ErrorAction SilentlyContinue) {
        $bakName = "$leaf.bak-$stamp-$suffix"
        $bakPath = Join-Path $parent $bakName
        $suffix++
    }
    Rename-Item -LiteralPath $Path -NewName $bakName
    Write-Host "  [!] Existing unmanaged $Label$leaf backed up -> $bakName" -ForegroundColor Yellow
    return $true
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
        if (-not (Backup-UnmanagedDir -Path $target -Label $Label)) {
            Remove-TargetSafely $target
        }
        if ($InstallMode -eq "Junction") {
            New-Item -ItemType Junction -Path $target -Target $folder.FullName | Out-Null
        } else {
            Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
            [System.IO.File]::WriteAllText((Join-Path $target ".brewjunk-managed"), "managed by brewjunk-skills`r`n", $utf8NoBom)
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
$foundLegacy = $legacy | Where-Object { $null -ne (Get-Item -LiteralPath (Join-Path $dstSkills $_) -Force -ErrorAction SilentlyContinue) }
if ($foundLegacy) {
    if ($CleanLegacy) {
        foreach ($name in $foundLegacy) {
            $legacySkillPath = Join-Path $dstSkills $name
            if (-not (Backup-UnmanagedDir -Path $legacySkillPath -Label "legacy skill ")) {
                Remove-TargetSafely $legacySkillPath
                Write-Host "  [-] Removed legacy skill: $name" -ForegroundColor Yellow
            }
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
        Write-Host "  [!] Warning: node not found on PATH; statusline.js, mode-gate.js, tool-gate.js, and worktree-hash.js require Node.js at runtime." -ForegroundColor Yellow
    }

    $statusJsDst  = Join-Path $brewjunkCliDir "statusline.js"
    $modeGateDst  = Join-Path $brewjunkCliDir "mode-gate.js"
    $toolGateDst  = Join-Path $brewjunkCliDir "tool-gate.js"
    $turnTimerDst = Join-Path $brewjunkCliDir "turn-timer.js"

    $settingsPath = Join-Path $agyCliDir "settings.json"
    $settingsObj = [ordered]@{}
    if (Test-Path -LiteralPath $settingsPath) {
        if (-not (Test-Path -LiteralPath "$settingsPath.bak")) {
            Copy-Item -LiteralPath $settingsPath -Destination "$settingsPath.bak" -Force
        }
        $rawJson = [System.IO.File]::ReadAllText($settingsPath)
        if ($rawJson.Trim()) {
            $parsed = $rawJson | ConvertFrom-Json
            foreach ($prop in $parsed.PSObject.Properties) {
                $settingsObj[$prop.Name] = $prop.Value
            }
        }
    }
    $prevStatusLine = $null
    if ($settingsObj.Contains("statusLine") -and $null -ne $settingsObj["statusLine"]) {
        $existingSL = $settingsObj["statusLine"]
        $isObj = ($existingSL -is [PSCustomObject]) -or ($existingSL -is [System.Collections.IDictionary])
        if ($isObj) {
            $existingCmd = if ($existingSL -is [System.Collections.IDictionary]) { [string]$existingSL["command"] } else { [string]$existingSL.command }
            if ($existingCmd -notmatch 'brewjunk|antigravity-cli[/\\]statusline\.(js|ps1|sh)') {
                $prevStatusLine = $existingSL
                Write-Host "  [!] Existing custom statusLine saved to statusLine.previous" -ForegroundColor Yellow
            } elseif ($existingSL -is [System.Collections.IDictionary] -and $existingSL.Contains("previous") -and $null -ne $existingSL["previous"]) {
                $prevStatusLine = $existingSL["previous"]
            } elseif ($existingSL.PSObject -and $existingSL.PSObject.Properties["previous"] -and $null -ne $existingSL.previous) {
                $prevStatusLine = $existingSL.previous
            }
        }
    }
    $newStatusLine = [ordered]@{
        type               = "command"
        command            = "node `"$statusJsDst`""
        enabled            = $true
        stack_with_default = $true
    }
    if ($null -ne $prevStatusLine) {
        $newStatusLine["previous"] = $prevStatusLine
    }
    $settingsObj["statusLine"] = $newStatusLine
    [System.IO.File]::WriteAllText($settingsPath, ($settingsObj | ConvertTo-Json -Depth 10), $utf8NoBom)
    Write-Host "  [+] Configured Node statusLine in $settingsPath (backup: settings.json.bak)" -ForegroundColor Green

    $configDir = Join-Path $geminiDir "config"
    New-Item -ItemType Directory -Force -Path $configDir | Out-Null
    $hooksPath = Join-Path $configDir "hooks.json"
    $hooksObj = [ordered]@{}
    if (Test-Path -LiteralPath $hooksPath) {
        if (-not (Test-Path -LiteralPath "$hooksPath.bak")) {
            Copy-Item -LiteralPath $hooksPath -Destination "$hooksPath.bak" -Force
        }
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
        matcher = "write_file|edit_file|run_command|manage_task"
        hooks   = $preToolHookList
    })
    $hooksObj["brewjunk-tool-gate"] = [ordered]@{
        PreToolUse = $preToolList
    }
    $stopList = New-Object System.Collections.ArrayList
    [void]$stopList.Add([ordered]@{
        type    = "command"
        command = "node `"$turnTimerDst`""
        timeout = 5
    })
    $hooksObj["brewjunk-turn-timer"] = [ordered]@{
        Stop = $stopList
    }
    [System.IO.File]::WriteAllText($hooksPath, ($hooksObj | ConvertTo-Json -Depth 10), $utf8NoBom)
    Write-Host "  [+] Configured brewjunk-mode-gate PreInvocation hook in $hooksPath" -ForegroundColor Green
    Write-Host "  [+] Configured brewjunk-tool-gate PreToolUse hook in $hooksPath" -ForegroundColor Green
    Write-Host "  [+] Configured brewjunk-turn-timer Stop hook in $hooksPath" -ForegroundColor Green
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
$xdgGitIgnore = Join-Path $HOME ".config\git\ignore"
$usingXdgIgnore = $false
if ($currentExcludes) {
    if ($currentExcludes -match '^~[/\\](.*)$') {
        $globalIgnore = Join-Path $HOME $Matches[1]
    } elseif ($currentExcludes -eq '~') {
        $globalIgnore = $HOME
    } else {
        $globalIgnore = $currentExcludes
    }
} elseif (Test-Path -LiteralPath $xdgGitIgnore) {
    $globalIgnore = $xdgGitIgnore
    $usingXdgIgnore = $true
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

if (-not $currentExcludes -and -not $usingXdgIgnore -and $hasGit) {
    git config --global core.excludesfile $globalIgnore
    Write-Host "  [+] Configured git core.excludesfile -> $globalIgnore" -ForegroundColor Green
}

function Get-FileEncodingByBom {
    param([string]$Path)
    $fs = [System.IO.File]::OpenRead($Path)
    try {
        $buf = New-Object byte[] 3
        $read = $fs.Read($buf, 0, 3)
    } finally {
        $fs.Dispose()
    }
    if ($read -ge 3 -and $buf[0] -eq 0xEF -and $buf[1] -eq 0xBB -and $buf[2] -eq 0xBF) {
        return New-Object System.Text.UTF8Encoding $true
    }
    if ($read -ge 2 -and $buf[0] -eq 0xFE -and $buf[1] -eq 0xFF) {
        return New-Object System.Text.UnicodeEncoding $true, $true
    }
    if ($read -ge 2 -and $buf[0] -eq 0xFF -and $buf[1] -eq 0xFE) {
        return New-Object System.Text.UnicodeEncoding $false, $true
    }
    return $utf8NoBom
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
        $profileEncoding = Get-FileEncodingByBom -Path $targetProfile
        $profileContent = [System.IO.File]::ReadAllText($targetProfile, $profileEncoding)
        if ($profileContent -notmatch 'profile-helpers\.ps1') {
            $prefix = if ($profileContent.Length -gt 0 -and -not $profileContent.EndsWith("`n")) { "`r`n" } else { "" }
            [System.IO.File]::WriteAllText($targetProfile, "$profileContent$prefix`r`n# BrewJunk Skills (agy-arch / agy-build)`r`n$dotSourceLine`r`n", $profileEncoding)
            Write-Host "  [+] Wired BrewJunk helpers into $targetProfile" -ForegroundColor Green
        } else {
            $parts = [regex]::Split($profileContent, '(\r?\n)')
            $updated = $false
            for ($i = 0; $i -lt $parts.Length; $i += 2) {
                if ($parts[$i].TrimStart() -notmatch '^#' -and $parts[$i] -match 'profile-helpers\.ps1' -and $parts[$i].Trim() -ne $dotSourceLine) {
                    $parts[$i] = $dotSourceLine
                    $updated = $true
                }
            }
            if ($updated) {
                [System.IO.File]::WriteAllText($targetProfile, ($parts -join ''), $profileEncoding)
                Write-Host "  [+] Updated BrewJunk helpers path in $targetProfile" -ForegroundColor Green
            } else {
                Write-Host "  [=] BrewJunk helpers already wired in $targetProfile" -ForegroundColor Gray
            }
        }
    }
}

Write-Host "`nDone! $skillCount skills + $agentCount agents ready." -ForegroundColor Cyan
if (-not $SkipProfile) {
    Write-Host "Reload your profile to enable agy-arch & agy-build:" -ForegroundColor Gray
    Write-Host "  . `$PROFILE" -ForegroundColor White
}
