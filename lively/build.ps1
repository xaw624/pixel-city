# Arma el zip de Pixel City para Lively Wallpaper desde Windows: dist\pixel-city-lively-<versión>.zip
# Hace lo mismo que lively/build.sh sin necesitar bash, zip ni ImageMagick (PowerShell 5.1 o 7).
#   powershell -ExecutionPolicy Bypass -File lively\build.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$utf8 = New-Object System.Text.UTF8Encoding $false   # sin BOM, como los demás JSON

$version = (Get-Content "$root\package\metadata.json" -Raw -Encoding UTF8 | ConvertFrom-Json).KPlugin.Version
$work = "$root\dist\lively"
$zip = "$root\dist\pixel-city-lively-$version.zip"
if (Test-Path $work) { Remove-Item -Recurse -Force $work }
if (Test-Path $zip) { Remove-Item -Force $zip }
New-Item -ItemType Directory -Force $work | Out-Null

Copy-Item "$root\lively\index.html", "$root\lively\LivelyProperties.json", "$root\package\contents\ui\scene.js" $work
Copy-Item "$root\LICENSE" "$work\LICENSE.txt"
# AppVersion sale de package/metadata.json (Lively pide cuatro números: 1.7.0 → 1.7.0.0).
$info = [IO.File]::ReadAllText("$root\lively\LivelyInfo.json", $utf8)
$info = $info -replace '"AppVersion":\s*"[^"]*"', "`"AppVersion`": `"$version.0`""
if ($info -notmatch [regex]::Escape("`"AppVersion`": `"$version.0`"")) { throw "No pude poner AppVersion" }
[IO.File]::WriteAllText("$work\LivelyInfo.json", $info, $utf8)

# Miniatura: la captura de noche reducida a un pixel por pixel de arte (1920×1080 → 480×270).
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile("$root\docs\noche.png")
$bmp = New-Object System.Drawing.Bitmap 480, 270
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
$g.DrawImage($src, 0, 0, 480, 270)
$bmp.Save("$work\thumbnail.jpg", [System.Drawing.Imaging.ImageFormat]::Jpeg)
$g.Dispose(); $bmp.Dispose(); $src.Dispose()

Compress-Archive -Path "$work\*" -DestinationPath $zip
Write-Output $zip
