# A tananyag/**/*.md fájlokból előállítja a js/tananyag.js-t, amelyet a weboldal betölt.
# Futtatás (a projekt mappájában):  powershell -ExecutionPolicy Bypass -File .\build.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$srcDir = Join-Path $root 'tananyag'
$outFile = Join-Path $root 'js\tananyag.js'
$utf8 = New-Object System.Text.UTF8Encoding($false)

$files = Get-ChildItem -Path $srcDir -Recurse -Filter '*.md' |
  Where-Object { $_.Name -ne 'README.md' } |
  Sort-Object FullName

$items = foreach ($f in $files) {
  [pscustomobject]@{
    path = ($f.FullName.Substring($root.Length + 1) -replace '\\', '/')
    text = [System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8)
  }
}

$json = ConvertTo-Json -InputObject @($items) -Depth 3 -Compress
$header = "// AUTOMATIKUSAN GENERALT FAJL - ne szerkeszd kezzel! Forras: tananyag/*.md, generalo: build.ps1`n"
[System.IO.File]::WriteAllText($outFile, $header + "window.TANANYAG_MD = " + $json + ";`n", $utf8)

Write-Host ("Kesz: {0} tananyagfajl -> js/tananyag.js" -f @($items).Count)
