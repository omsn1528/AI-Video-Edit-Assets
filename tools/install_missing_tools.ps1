# Run in PowerShell to finish installing any missing AI video editing tools (skips duplicates)
$ErrorActionPreference = "Continue"

Write-Host "=== 1. Checking FFmpeg & Node ===" -ForegroundColor Cyan
ffmpeg -version | Select-Object -First 1
node --version

Write-Host "`n=== 2. Installing Remotion CLI (if missing) ===" -ForegroundColor Cyan
if (-not (Get-Command remotion -ErrorAction SilentlyContinue)) {
    npm install -g @remotion/cli --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000
} else {
    Write-Host "remotion already installed." -ForegroundColor Green
}

Write-Host "`n=== 3. Checking HyperFrames ===" -ForegroundColor Cyan
if (-not (Get-Command hyperframes -ErrorAction SilentlyContinue)) {
    npm install -g hyperframes --fetch-retries=5 --fetch-retry-mintimeout=20000 --fetch-retry-maxtimeout=120000
} else {
    Write-Host "hyperframes already installed." -ForegroundColor Green
}

Write-Host "`n=== 4. Installing Python Whisper & Video Utilities ===" -ForegroundColor Cyan
pip install --default-timeout=120 --retries 10 --upgrade faster-whisper video-utils moviepy scenedetect ffmpeg-python pydub playwright scipy

Write-Host "`n=== 5. Ensuring Playwright Chromium is installed (for website/news scroll recording) ===" -ForegroundColor Cyan
python -m playwright install chromium

Write-Host "`n=== 6. Verification ===" -ForegroundColor Cyan
foreach ($cmd in @("ffmpeg", "ffprobe", "yt-dlp", "hyperframes", "remotion")) {
    $c = Get-Command $cmd -ErrorAction SilentlyContinue
    if ($c) { Write-Host "[OK] $cmd -> $($c.Source)" -ForegroundColor Green }
    else { Write-Host "[MISSING] $cmd" -ForegroundColor Red }
}
python -c "import faster_whisper, moviepy, scenedetect, ffmpeg, pydub, playwright, scipy, cv2; print('[OK] All Python video modules imported successfully!')"
