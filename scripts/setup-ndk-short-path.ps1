# Copy NDK to C:\djkw-ndk so the linker is not blocked by Defender / Controlled folder access
# when Gradle runs from node_modules under a long path with spaces.
#
# Run once (Admin NOT required):
#   .\scripts\setup-ndk-short-path.ps1
#
# Then add Defender exclusion for: C:\djkw-ndk
# Then: cd android; .\gradlew.bat --stop; cd ..; npm run android

$ErrorActionPreference = "Stop"

$ndkVersion = "26.1.10909125"
$sdkRoot = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }
$src = Join-Path $sdkRoot "ndk\$ndkVersion"
$destRoot = "C:\djkw-ndk"
$dest = Join-Path $destRoot $ndkVersion

if (-not (Test-Path -LiteralPath $src)) {
    Write-Error "NDK not found at $src - install NDK $ndkVersion in Android SDK Manager."
    exit 1
}

Write-Host "[ndk-mirror] Source: $src"
Write-Host "[ndk-mirror] Dest:   $dest"

New-Item -ItemType Directory -Force -Path $destRoot | Out-Null

if (Test-Path -LiteralPath $dest) {
    Write-Host "[ndk-mirror] Destination already exists; skipping copy."
} else {
    Write-Host "[ndk-mirror] Copying (may take a few minutes)..."
    robocopy $src $dest /MIR /NFL /NDL /NJH /NJS /nc /ns /np | Out-Null
    if ($LASTEXITCODE -ge 8) {
        Write-Error "robocopy failed with exit code $LASTEXITCODE"
        exit 1
    }
    Write-Host "[ndk-mirror] Copy done."
}

$localProps = Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..\android")).Path "local.properties"
$ndkDirLine = "ndk.dir=$($dest -replace '\\','\\\\')"

$lines = @()
if (Test-Path -LiteralPath $localProps) {
    $lines = Get-Content -LiteralPath $localProps
    $lines = $lines | Where-Object { $_ -notmatch '^\s*ndk\.dir\s*=' }
}
$lines += $ndkDirLine
Set-Content -LiteralPath $localProps -Value $lines -Encoding UTF8

Write-Host "[ndk-mirror] Wrote ndk.dir in android\local.properties"
Write-Host ""
Write-Host "NEXT:"
Write-Host "  1) Windows Security -> Exclusions -> add folder C:\djkw-ndk"
Write-Host "  2) cd android; .\gradlew.bat --stop; cd .."
Write-Host "  3) npm run android"
