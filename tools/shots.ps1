# 점검 캡처(헤드리스 크롬 창 최소 폭 500px라 모바일은 500px로): 로컬 서버(tools/serve.ps1) 실행 중일 때 크롬 헤드리스로 docs/shots 에 저장
$chrome = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
$out = Join-Path (Split-Path $PSScriptRoot) 'docs\shots'
New-Item -ItemType Directory -Force $out | Out-Null
$base = 'http://localhost:8765/'
$list = @(
  @('m-01-cover', '', '500,960', 2500),
  @('m-02-walk-high', '?shot=walk&q=high', '500,960', 5200),
  @('m-03-popup-halmang', '?shot=1&q=high#halmang', '500,960', 7000),
  @('m-04-paint-beach', '?shot=1&q=high#beach', '500,960', 3600),
  @('m-05-parallax-munchugwan', '?shot=1&q=high#munchugwan', '500,960', 3500),
  @('m-06-collect-bultuk', '?shot=collect&q=high#bultuk', '500,960', 3300),
  @('m-07-party', '?shot=party&q=high', '500,960', 4200),
  @('m-08-walk-mid', '?shot=walk&q=mid', '500,960', 5200),
  @('m-09-walk-low', '?shot=walk&q=low', '500,960', 4200),
  @('pc-01-walk-high', '?shot=walk&q=high', '1280,800', 5200),
  @('pc-02-parallax-crossroad', '?shot=1&q=high#crossroad', '1280,800', 3500)
)
foreach ($s in $list) {
  $tmp = Join-Path $env:TEMP ('shot-' + [guid]::NewGuid())
  $file = Join-Path $out ($s[0] + '.png')
  & $chrome --headless=new --disable-gpu-sandbox --use-angle=swiftshader --enable-unsafe-swiftshader --hide-scrollbars --user-data-dir="$tmp" --window-size=$($s[2]) --virtual-time-budget=$($s[3]) --screenshot="$file" ($base + $s[1]) 2>$null | Out-Null
  Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
  "{0} {1}" -f $s[0], (Test-Path $file)
}
