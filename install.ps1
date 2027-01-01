<#
.SYNOPSIS
  Installs brewjunk-skills into ~/.gemini/skills, initializes ~/.gemini/MY_STYLE.md,
  and configures ~/.gitignore_global for .agent/.
#>
param(
    [ValidateSet("Junction", "Copy")]
    [string]$Mode = "Junction",
    [switch]$CleanLegacy
)

$ErrorActionPreference = "Stop"
$repoRoot  = Split-Path -Parent $MyInvocation.MyCommand.Path
$srcSkills = Join-Path $repoRoot "skills"
$geminiDir = Join-Path $HOME ".gemini"
$dstSkills = Join-Path $geminiDir "skills"

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  >> BREWJUNK SKILLS  |  Windows Installer ($Mode)" -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

New-Item -ItemType Directory -Force -Path $dstSkills | Out-Null

# 1. Optional cleanup of replaced third-party/legacy skills
$legacy = @("clear-head-onward", "code-review", "diagnosing-bugs", "handle-git", "handoff", "implement")
$foundLegacy = $legacy | Where-Object { Test-Path (Join-Path $dstSkills $_) }
if ($foundLegacy) {
    if ($CleanLegacy) {
        foreach ($name in $foundLegacy) {
            Remove-Item -LiteralPath (Join-Path $dstSkills $name) -Recurse -Force
            Write-Host "  [-] Removed legacy skill: $name" -ForegroundColor Yellow
        }
    } else {
        Write-Host "  [!] Legacy skills detected: $($foundLegacy -join ', ')" -ForegroundColor Yellow
        Write-Host "      Re-run with -CleanLegacy to remove them." -ForegroundColor DarkYellow
    }
}

# Remove stray third-party README.md inside ~/.gemini/skills if present
$strayReadme = Join-Path $dstSkills "README.md"
if ($CleanLegacy -and (Test-Path -LiteralPath $strayReadme)) {
    Remove-Item -LiteralPath $strayReadme -Force
    Write-Host "  [-] Removed stray skills\README.md" -ForegroundColor Yellow
}

# 2. Install each BrewJunk skill (Directory Junction needs no Admin on Windows)
$skillFolders = Get-ChildItem -LiteralPath $srcSkills -Directory | Sort-Object Name
foreach ($folder in $skillFolders) {
    $target = Join-Path $dstSkills $folder.Name
    if (Test-Path -LiteralPath $target) {
        Remove-Item -LiteralPath $target -Recurse -Force
    }
    if ($Mode -eq "Junction") {
        New-Item -ItemType Junction -Path $target -Target $folder.FullName | Out-Null
    } else {
        Copy-Item -LiteralPath $folder.FullName -Destination $target -Recurse -Force
    }
    Write-Host "  [+] Installed /$($folder.Name)" -ForegroundColor Green
}

# 3. Install MY_STYLE.md at ~/.gemini/MY_STYLE.md (migrate from skills\ if needed)
$styleDst = Join-Path $geminiDir "MY_STYLE.md"
$oldStyle = Join-Path $dstSkills "MY_STYLE.md"
if (-not (Test-Path -LiteralPath $styleDst)) {
    if (Test-Path -LiteralPath $oldStyle) {
        Move-Item -LiteralPath $oldStyle -Destination $styleDst
        Write-Host "  [+] Migrated MY_STYLE.md -> $styleDst" -ForegroundColor Green
    } else {
        Copy-Item -LiteralPath (Join-Path $repoRoot "MY_STYLE.example.md") -Destination $styleDst
        Write-Host "  [+] Created $styleDst (customize to your taste)" -ForegroundColor Green
    }
} else {
    Write-Host "  [=] Preserved existing $styleDst" -ForegroundColor Gray
}

# 4. Ensure ~/.gitignore_global ignores .agent/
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

Write-Host "`nDone! $($skillFolders.Count) skills ready in Gemini CLI." -ForegroundColor Cyan
