# 로컬 미리보기 서버 (빌드 없음). 사용: powershell -File tools/serve.ps1 [-Port 8765]
# POST /__save?path=상대경로 : 개발용 부품 저장(작업 폴더 안만 허용)
param([int]$Port = 8765)
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$types = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8';
  '.json'='application/json'; '.webp'='image/webp'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg';
  '.svg'='image/svg+xml'; '.mp4'='video/mp4'; '.pdf'='application/pdf'; '.md'='text/plain; charset=utf-8'; '.woff2'='font/woff2' }
$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://localhost:$Port/")
$l.Start()
Write-Host "serving $root at http://localhost:$Port/"
while ($l.IsListening) {
  $c = $l.GetContext(); $q = $c.Request; $s = $c.Response
  try {
    $rel = [Uri]::UnescapeDataString($q.Url.AbsolutePath.TrimStart('/'))
    if ($q.HttpMethod -eq 'POST' -and $rel -eq '__save') {
      $p = $q.QueryString['path']
      $full = [IO.Path]::GetFullPath((Join-Path $root $p))
      if (-not $full.StartsWith($root)) { throw 'bad path' }
      New-Item -ItemType Directory -Force (Split-Path $full) | Out-Null
      $fs = [IO.File]::Create($full); $q.InputStream.CopyTo($fs); $fs.Close()
      $b = [Text.Encoding]::UTF8.GetBytes("ok $p"); $s.OutputStream.Write($b, 0, $b.Length)
    } else {
      if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
      $base = $root
      if ($rel.StartsWith('__raw/')) { $base = (Split-Path $root); $rel = $rel.Substring(6) } # 개발용: 상위 폴더 원본 읽기 전용
      $full = [IO.Path]::GetFullPath((Join-Path $base $rel))
      if ($full.StartsWith($base) -and (Test-Path $full -PathType Leaf)) {
        $ext = [IO.Path]::GetExtension($full).ToLower()
        $s.ContentType = if ($types[$ext]) { $types[$ext] } else { 'application/octet-stream' }
        $s.Headers.Add('Cache-Control', 'no-store')
        $bytes = [IO.File]::ReadAllBytes($full); $s.ContentLength64 = $bytes.Length
        $s.OutputStream.Write($bytes, 0, $bytes.Length)
      } else { $s.StatusCode = 404 }
    }
  } catch { $s.StatusCode = 500 } finally { $s.Close() }
}
