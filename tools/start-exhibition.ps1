param([int]$Port = 8001)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$env:PORT = [string]$Port
if (-not $env:GEMINI_API_KEY -and -not $env:GEMINI_DEV_PROXY) {
    # Reuse the project's existing server API. No provider key is copied to the browser.
    $env:GEMINI_DEV_PROXY = 'https://semantic-map-mvp.vercel.app/api/gemini'
}
Write-Host "Exhibition V0.1: http://127.0.0.1:$Port/exhibition.html"
Write-Host 'Keep this terminal open while playing. Press Ctrl+C to stop.'
node dev-server.js
