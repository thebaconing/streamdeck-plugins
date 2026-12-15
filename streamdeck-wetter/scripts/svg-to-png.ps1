# Rendert ein SVG mit Edge (headless) als PNG in der angegebenen Größe.
# Aufruf: powershell -File scripts/svg-to-png.ps1 <svg> <png> <breite> [<höhe>]
param(
	[Parameter(Mandatory)] [string] $Svg,
	[Parameter(Mandatory)] [string] $Png,
	[Parameter(Mandatory)] [int] $Width,
	[int] $Height = 0
)
$ErrorActionPreference = "Stop"
if ($Height -le 0) { $Height = $Width }

$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
	Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge nicht gefunden" }

$svgPath = (Resolve-Path $Svg).Path
$pngPath = if ([IO.Path]::IsPathRooted($Png)) { [IO.Path]::GetFullPath($Png) } else { [IO.Path]::GetFullPath((Join-Path (Get-Location) $Png)) }
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("svg2png-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
try {
	$html = Join-Path $tmp "page.html"
	$uri = ([Uri]$svgPath).AbsoluteUri
	"<!doctype html><html><body style='margin:0;background:transparent'><img src='$uri' style='display:block;width:${Width}px;height:${Height}px'></body></html>" |
		Set-Content $html -Encoding utf8
	$args = @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--default-background-color=00000000",
		"`"--user-data-dir=$tmp\profile`"", "--window-size=$Width,$Height", "`"--screenshot=$pngPath`"", ([Uri]$html).AbsoluteUri)
	# Edge schreibt Statusmeldungen nach stderr – in eine Datei umleiten, damit PowerShell sie nicht als Fehler wertet.
	Start-Process $edge -ArgumentList $args -Wait -NoNewWindow -RedirectStandardError "$tmp\stderr.txt" -RedirectStandardOutput "$tmp\stdout.txt"
	if (-not (Test-Path $pngPath)) { throw "PNG wurde nicht erzeugt: $pngPath" }
}
finally {
	Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
