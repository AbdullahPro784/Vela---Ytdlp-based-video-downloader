$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$dist = "C:/Users/User/Desktop/Web%20Apps/Vela/dist/index.html"
$outDir = "C:\Users\User\Desktop\Web Apps\Vela\docs\screenshots"
$tmpDir = Join-Path $env:TEMP "chrome_shots"

if (-not (Test-Path $outDir)) {
    New-Item -ItemType Directory -Force -Path $outDir | Out-Null
}
if (-not (Test-Path $tmpDir)) {
    New-Item -ItemType Directory -Force -Path $tmpDir | Out-Null
}

$targets = @(
    @{ Name = "01-downloader-main.png"; Url = "file:///$dist?view=downloader" },
    @{ Name = "02-format-inspector.png"; Url = "file:///$dist?view=downloader&inspect=1" },
    @{ Name = "03-media-library.png"; Url = "file:///$dist?view=library" },
    @{ Name = "04-subscriptions.png"; Url = "file:///$dist?view=subscriptions" },
    @{ Name = "05-history-logs.png"; Url = "file:///$dist?view=history" },
    @{ Name = "06-settings-general.png"; Url = "file:///$dist?view=settings&tab=general" },
    @{ Name = "07-settings-template-builder.png"; Url = "file:///$dist?view=settings&tab=downloads" },
    @{ Name = "08-command-spotlight.png"; Url = "file:///$dist?spotlight=1" },
    @{ Name = "09-embedded-terminal.png"; Url = "file:///$dist?terminal=1" },
    @{ Name = "10-batch-import.png"; Url = "file:///$dist?view=downloader&batch=1" }
)

foreach ($t in $targets) {
    $outFile = Join-Path $outDir $t.Name
    $profileDir = Join-Path $tmpDir ([System.Guid]::NewGuid().ToString("N"))
    Write-Host "Capturing $($t.Name)..."
    
    $url = $t.Url
    
    & $chrome --headless=new --disable-gpu --no-sandbox --allow-file-access-from-files --user-data-dir="$profileDir" --virtual-time-budget=3500 "--screenshot=$outFile" --window-size=1280,820 "$url" *>$null
    
    Start-Sleep -Seconds 4
}

Write-Host "`nAll screenshots captured! Results:"
Get-ChildItem $outDir | Select-Object Name, Length, LastWriteTime | Format-Table
