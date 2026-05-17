# Adds Windows Defender folder exclusions for Android NDK + this repo.
# REQUIRED when builds fail with: ld.lld.exe Access is denied (0x5)
# even after npm run ndk:unblock-windows
#
# Run PowerShell AS ADMINISTRATOR from repo root:
#   .\scripts\add-defender-ndk-exclusions.ps1

$ErrorActionPreference = "Stop"

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Error "Run this script in an elevated (Administrator) PowerShell window."
    exit 1
}

$sdkRoot = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

$paths = @(
    "C:\djkw-ndk",
    (Join-Path $sdkRoot "ndk"),
    $repoRoot
)

foreach ($p in $paths) {
    if (-not (Test-Path -LiteralPath $p)) {
        Write-Warning "[defender] Path not found, skipping: $p"
        continue
    }
    try {
        Add-MpPreference -ExclusionPath $p -ErrorAction Stop
        Write-Host "[defender] Exclusion added:" $p
    } catch {
        if ($_.Exception.Message -match "already exists") {
            Write-Host "[defender] Already excluded:" $p
        } else {
            Write-Warning "[defender] $($_.Exception.Message)"
        }
    }
}

$processes = @("ld.lld.exe", "clang++.exe", "java.exe", "ninja.exe")
foreach ($proc in $processes) {
    try {
        Add-MpPreference -ExclusionProcess $proc -ErrorAction Stop
        Write-Host "[defender] Process exclusion added:" $proc
    } catch {
        if ($_.Exception.Message -match "already exists") {
            Write-Host "[defender] Process already excluded:" $proc
        } else {
            Write-Warning "[defender] $proc : $($_.Exception.Message)"
        }
    }
}

Write-Host ""
Write-Host "Done. Close this terminal, then from a normal shell:"
Write-Host "  cd android"
Write-Host "  .\gradlew.bat --stop"
Write-Host "  cd .."
Write-Host "  npm run android"
