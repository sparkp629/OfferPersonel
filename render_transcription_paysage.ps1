param(
    [ValidateSet('Preview', 'Full')]
    [string]$Mode = 'Preview',
    [string]$SeriesId = 'preuves-evangeliques-05',
    [string]$AudioPath = 'public\audio\series\preuves-evangeliques-05\transcription-source.mp3',
    [string]$TranscriptPath = 'public\transcription\series\preuves-evangeliques-05\transcript.remotion.json'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

foreach ($value in @($SeriesId)) {
    if ($value -notmatch '^[a-z0-9][a-z0-9-]*$') {
        throw "SeriesId invalide : '$value'. Utilise des minuscules, chiffres et tirets."
    }
}

$audioFullPath = Join-Path $projectRoot $AudioPath
$transcriptFullPath = Join-Path $projectRoot $TranscriptPath
$metadataPath = Join-Path $projectRoot "public\transcription\series\$SeriesId\course-metadata.json"
foreach ($required in @($audioFullPath, $transcriptFullPath, $metadataPath)) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) {
        throw "Fichier requis introuvable : $required"
    }
}
$metadata = Get-Content -LiteralPath $metadataPath -Raw -Encoding UTF8 | ConvertFrom-Json
if ($metadata.citationsReviewed -ne $true) { throw 'Les citations doivent être vérifiées avant le rendu.' }
if (-not (Get-Command ffprobe -ErrorAction SilentlyContinue)) { throw 'ffprobe introuvable.' }
$durationText = & ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $audioFullPath
if ($LASTEXITCODE -ne 0) { throw 'Impossible de mesurer la durée audio.' }
$actualDuration = [double]::Parse(($durationText | Select-Object -First 1), [Globalization.CultureInfo]::InvariantCulture)
if ([Math]::Abs($actualDuration - [double]$metadata.audioDuration) -gt 0.05) { throw 'Durée déclarée différente de la durée audio mesurée par ffprobe.' }
if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    throw 'npx.cmd est introuvable. Vérifie que Node.js est installé et accessible dans le PATH.'
}

$outputRoot = Join-Path $projectRoot (Join-Path 'out\series' (Join-Path $SeriesId 'landscape'))
$runStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outputDir = Join-Path $outputRoot $runStamp
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

if ($Mode -eq 'Preview') {
    $outputPath = Join-Path $outputDir 'transcription-paysage-apercu-30s.mp4'
    $renderArgs = @('remotion','render','src/index.ts','TranscriptionFRAR',$outputPath,'--codec=h264','--crf=18','--frames=0-899','--concurrency=1','--timeout=120000')
    Write-Host 'Rendu de contrôle : 30 secondes, paysage 1920x1080, vitesse normale (x1).' -ForegroundColor Cyan
}
else {
    $outputPath = Join-Path $outputDir 'transcription-paysage-integrale.mp4'
    $renderArgs = @('remotion','render','src/index.ts','TranscriptionFRAR',$outputPath,'--codec=h264','--crf=18','--concurrency=1','--timeout=120000')
    Write-Host 'Rendu intégral : paysage 1920x1080, vitesse normale (x1).' -ForegroundColor Cyan
}
Write-Host "Série : $SeriesId"
Write-Host "Vérifie que les chemins passés ici correspondent à src/transcription-course.config.ts."
Write-Host "Sortie : $outputPath"
& npx.cmd @renderArgs
if ($LASTEXITCODE -ne 0) { throw "Échec du rendu paysage. Code de sortie : $LASTEXITCODE" }
Write-Host "`nRendu terminé : $outputPath" -ForegroundColor Green
