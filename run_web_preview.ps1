param(
    [int]$Port = 8060,
    [string]$BuildDir = "build\web"
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetDir = Join-Path $ProjectRoot $BuildDir
$IndexPath = Join-Path $TargetDir "index.html"

if (-not (Test-Path $IndexPath)) {
    Write-Host ""
    Write-Host "[ERROR] Exported Web build not found at: $IndexPath" -ForegroundColor Red
    Write-Host "To generate the browser build in Godot 4.7.2:" -ForegroundColor Yellow
    Write-Host "  1. Open D:\LTA1 in Godot 4.7.2 Stable"
    Write-Host "  2. Go to Project -> Export..."
    Write-Host "  3. Select the 'Web' preset (already configured in export_presets.cfg)"
    Write-Host "  4. Click 'Export Project...' and save to: build/web/index.html"
    Write-Host "  5. Re-run .\run_web_preview.ps1"
    exit 1
}

$wasmFiles = Get-ChildItem -Path $TargetDir -Filter "*.wasm" -ErrorAction SilentlyContinue
$pckFiles = Get-ChildItem -Path $TargetDir -Filter "*.pck" -ErrorAction SilentlyContinue
$jsFiles = Get-ChildItem -Path $TargetDir -Filter "*.js" -ErrorAction SilentlyContinue

if ($wasmFiles.Count -eq 0 -or $pckFiles.Count -eq 0 -or $jsFiles.Count -eq 0) {
    Write-Host "[ERROR] Incomplete Web export in $TargetDir (missing .wasm, .pck, or .js file)." -ForegroundColor Red
    exit 1
}

$Url = "http://localhost:$Port/index.html"
Write-Host "Starting LTA 1 local browser preview server..." -ForegroundColor Cyan
Write-Host "Serving directory: $TargetDir"
Write-Host "Open URL: $Url" -ForegroundColor Green
Write-Host "Press Ctrl+C to stop the server."

$pythonCmd = Get-Command python -ErrorAction SilentlyContinue
if ($pythonCmd) {
    try { Start-Process $Url | Out-Null } catch {}
    Push-Location $TargetDir
    try {
        & $pythonCmd.Source -m http.server $Port --bind 127.0.0.1
    } finally {
        Pop-Location
    }
    exit 0
}

Write-Host "Python not found on PATH; using built-in PowerShell TcpListener HTTP server..." -ForegroundColor Yellow
$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".wasm" = "application/wasm"
    ".pck"  = "application/octet-stream"
    ".png"  = "image/png"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".css"  = "text/css; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
try { Start-Process $Url | Out-Null } catch {}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $reqLine = $reader.ReadLine()
            while ($true) {
                $hdr = $reader.ReadLine()
                if ([string]::IsNullOrEmpty($hdr)) { break }
            }
            $reqPath = "index.html"
            if ($reqLine -match '^(?:GET|HEAD)\s+([^\s\?]+)') {
                $p = $Matches[1].TrimStart('/')
                if (-not [string]::IsNullOrWhiteSpace($p)) { $reqPath = $p }
            }
            $safeRel = $reqPath -replace '/', '\'
            $fullFile = [System.IO.Path]::GetFullPath((Join-Path $TargetDir $safeRel))
            $rootFull = [System.IO.Path]::GetFullPath($TargetDir)
            if (-not $fullFile.StartsWith($rootFull) -or -not (Test-Path $fullFile -PathType Leaf)) {
                $respHdr = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 404 Not Found`r`nContent-Length: 9`r`nConnection: close`r`n`r`nNot Found")
                $stream.Write($respHdr, 0, $respHdr.Length)
            } else {
                $ext = [System.IO.Path]::GetExtension($fullFile).ToLowerInvariant()
                $ctype = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
                $body = [System.IO.File]::ReadAllBytes($fullFile)
                $hdrText = "HTTP/1.1 200 OK`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
                $hdrBytes = [System.Text.Encoding]::ASCII.GetBytes($hdrText)
                $stream.Write($hdrBytes, 0, $hdrBytes.Length)
                $stream.Write($body, 0, $body.Length)
            }
        } catch {
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
