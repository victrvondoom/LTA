param([int]$Port = 8065)

$ErrorActionPreference = "Stop"
$PreviewDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".png"  = "image/png"
    ".svg"  = "image/svg+xml"
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
Write-Host "LTA 1 browser preview listening at http://localhost:$Port/"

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
            $fullFile = [System.IO.Path]::GetFullPath((Join-Path $PreviewDir $safeRel))
            $rootFull = [System.IO.Path]::GetFullPath($PreviewDir)
            if (-not $fullFile.StartsWith($rootFull) -or -not (Test-Path $fullFile -PathType Leaf)) {
                $respHdr = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 404 Not Found`r`nContent-Length: 9`r`nConnection: close`r`n`r`nNot Found")
                $stream.Write($respHdr, 0, $respHdr.Length)
            } else {
                $ext = [System.IO.Path]::GetExtension($fullFile).ToLowerInvariant()
                $ctype = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
                $body = [System.IO.File]::ReadAllBytes($fullFile)
                $hdrText = "HTTP/1.1 200 OK`r`nContent-Type: $ctype`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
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
