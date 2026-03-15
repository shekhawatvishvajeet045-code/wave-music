# WaveTune Local HTTP Server (PowerShell)
$root = "c:\Users\hp5cd\OneDrive\Desktop\new wave"
$port = 8080

$http = [System.Net.HttpListener]::new()
$http.Prefixes.Add("http://localhost:$port/")
$http.Start()

Write-Host "WaveTune server running at http://localhost:$port" -ForegroundColor Green
Write-Host "Open: http://localhost:$port/login.html" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop." -ForegroundColor Yellow

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css'
    '.js'   = 'application/javascript'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.ico'  = 'image/x-icon'
    '.json' = 'application/json'
    '.webp' = 'image/webp'
}

while ($http.IsListening) {
    $ctx      = $http.GetContext()
    $req      = $ctx.Request
    $res      = $ctx.Response

    $urlPath  = $req.Url.LocalPath
    if ($urlPath -eq '/') { $urlPath = '/login.html' }

    $filePath = Join-Path $root ($urlPath.TrimStart('/').Replace('/', '\'))

    if (Test-Path $filePath -PathType Leaf) {
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $ext   = [System.IO.Path]::GetExtension($filePath).ToLower()
        $res.ContentType     = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'text/plain' }
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
        Write-Host "  200 $urlPath" -ForegroundColor DarkGray
    } else {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
        $res.StatusCode      = 404
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
        Write-Host "  404 $urlPath" -ForegroundColor DarkYellow
    }
    $res.OutputStream.Close()
}
