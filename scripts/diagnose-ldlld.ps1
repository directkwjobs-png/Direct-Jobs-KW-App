# Writes NDJSON to debug-145adc.log (session 145adc) for ld.lld Access denied diagnosis.
# Run from repo root: .\scripts\diagnose-ldlld.ps1

$ErrorActionPreference = "Continue"
$logPath = Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..")).Path "debug-145adc.log"
$sessionId = "145adc"
$runId = "diag-$(Get-Date -Format 'yyyyMMdd-HHmmss')"

function Write-DebugLog {
    param([string]$hypothesisId, [string]$location, [string]$message, [hashtable]$data = @{})
    $entry = @{
        sessionId   = $sessionId
        runId       = $runId
        hypothesisId = $hypothesisId
        location    = $location
        message     = $message
        data        = $data
        timestamp   = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    } | ConvertTo-Json -Compress
    Add-Content -LiteralPath $logPath -Value $entry -Encoding UTF8
}

$lld = "C:\djkw-ndk\26.1.10909125\toolchains\llvm\prebuilt\windows-x86_64\bin\ld.lld.exe"
$cxxDir = Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..")).Path "node_modules\react-native-reanimated\android\.cxx\Debug\93m734og\x86_64"

Write-DebugLog "H1" "diagnose-ldlld.ps1:start" "diagnostic run started" @{
    lldExists = (Test-Path -LiteralPath $lld)
    cxxDirExists = (Test-Path -LiteralPath $cxxDir)
}

# H1: Defender real-time / ASR blocks linker when parent is Java
try {
    $mp = Get-MpComputerStatus -ErrorAction Stop
    Write-DebugLog "H1" "diagnose-ldlld.ps1:defender" "Defender status" @{
        RealTimeProtectionEnabled = $mp.RealTimeProtectionEnabled
        IoavProtectionEnabled     = $mp.IoavProtectionEnabled
        AMServiceEnabled          = $mp.AMServiceEnabled
    }
    $excl = (Get-MpPreference -ErrorAction SilentlyContinue).ExclusionPath
    Write-DebugLog "H1" "diagnose-ldlld.ps1:exclusions" "Defender path exclusions" @{
        paths = @($excl)
        hasDjkwNdk = ($excl -contains "C:\djkw-ndk") -or (@($excl | Where-Object { $_ -like "*djkw-ndk*" }).Count -gt 0)
        hasRepo    = (@($excl | Where-Object { $_ -like "*Direct Jobs KW*" }).Count -gt 0)
    }
} catch {
    Write-DebugLog "H1" "diagnose-ldlld.ps1:defender" "Could not read Defender" @{ error = $_.Exception.Message }
}

# H2: ld.lld blocked only from Gradle-like cwd (cmd from .cxx)
try {
    $p = Start-Process -FilePath "cmd.exe" -ArgumentList "/C", "cd /d `"$cxxDir`" && `"$lld`" --version" -Wait -PassThru -NoNewWindow
    Write-DebugLog "H2" "diagnose-ldlld.ps1:cmd-cxx" "cmd+ld.lld from reanimated cxx dir" @{ exitCode = $p.ExitCode }
} catch {
    Write-DebugLog "H2" "diagnose-ldlld.ps1:cmd-cxx" "cmd test failed" @{ error = $_.Exception.Message }
}

# H3: Java parent cannot spawn ld.lld (ASR / CFA)
$javaExe = (Get-Command java -ErrorAction SilentlyContinue).Source
if ($javaExe) {
    $javaLauncher = @"
public class LldProbe {
  public static void main(String[] a) throws Exception {
    Process p = new ProcessBuilder("cmd.exe", "/C", "cd /d `"$($cxxDir -replace '\\','\\\\')`" && `"$lld`" --version")
      .redirectErrorStream(true).start();
    int code = p.waitFor();
    System.out.println("EXIT:" + code);
  }
}
"@
    $tmp = Join-Path $env:TEMP "lld-probe-$(Get-Random)"
    New-Item -ItemType Directory -Force -Path $tmp | Out-Null
    Set-Content -Path (Join-Path $tmp "LldProbe.java") -Value $javaLauncher -Encoding UTF8
    Push-Location $tmp
    javac LldProbe.java 2>&1 | Out-Null
    $jp = Start-Process -FilePath $javaExe -ArgumentList "LldProbe" -Wait -PassThru -NoNewWindow -WorkingDirectory $tmp
    Pop-Location
    Write-DebugLog "H3" "diagnose-ldlld.ps1:java-spawn" "java spawned cmd+ld.lld" @{ java = $javaExe; exitCode = $jp.ExitCode }
} else {
    Write-DebugLog "H3" "diagnose-ldlld.ps1:java-spawn" "java not on PATH" @{}
}

# H4: File lock / permissions on ld.lld.exe
try {
    $acl = (Get-Acl -LiteralPath $lld).AccessToString
    $stream = [System.IO.File]::Open($lld, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
    $stream.Close()
    Write-DebugLog "H4" "diagnose-ldlld.ps1:acl" "ld.lld readable/openable" @{ canOpen = $true; aclPreview = $acl.Substring(0, [Math]::Min(200, $acl.Length)) }
} catch {
    Write-DebugLog "H4" "diagnose-ldlld.ps1:acl" "ld.lld open failed" @{ error = $_.Exception.Message }
}

Write-Host "Wrote diagnostic log: $logPath"
Write-Host "RunId: $runId"
