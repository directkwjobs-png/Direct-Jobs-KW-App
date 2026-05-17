# Removes "blocked" (Mark of the Web) streams from NDK executables - often fixes:
# ld.lld.exe / clang++.exe Access is denied (0x5) when antivirus is not blocking.
#
# Usage (PowerShell, from repo root):
#   .\scripts\unblock-ndk-windows.ps1
#
# Optionally set ANDROID_SDK_ROOT if your SDK lives elsewhere.

$ErrorActionPreference = "Continue"
$sdkRoot = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA "Android\Sdk" }

$patterns = @(
    Join-Path $sdkRoot "ndk\*\toolchains\llvm\prebuilt\windows-x86_64\bin\*.exe"
)

$count = 0
foreach ($pat in $patterns) {
    $items = @(Get-Item -Path $pat -ErrorAction SilentlyContinue)
    foreach ($exe in $items) {
        try {
            Unblock-File -LiteralPath $exe.FullName -ErrorAction Stop
            Write-Host "[unblock-ndk] OK:" $exe.Name
            $count++
        } catch {
            Write-Warning "[unblock-ndk] $($exe.FullName): $($_.Exception.Message)"
        }
    }
}

if ($count -eq 0) {
    Write-Warning "[unblock-ndk] No binaries matched. Install NDK side-by-side in SDK Manager (e.g. 26.1.10909125). SDK root: $sdkRoot"
    exit 1
}

Write-Host "[unblock-ndk] Unblocked $count executable(s)."
exit 0
