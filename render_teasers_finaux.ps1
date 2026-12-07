$ErrorActionPreference = 'Stop'

# Ce script doit être placé à la racine du projet Remotion.
$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) {
    throw "npx.cmd est introuvable. Vérifie que Node.js est installé et accessible dans le PATH."
}

$outputRoot = Join-Path $projectRoot 'out\teasers-finaux'
$runStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$outputDir = Join-Path $outputRoot $runStamp
New-Item -ItemType Directory -Path $outputDir -Force | Out-Null

$jobs = @(
    @{ Composition = 'Teaser01Question';       File = 'teaser-01-question-ouverte.mp4' },
    @{ Composition = 'Teaser02Hypostase';       File = 'teaser-02-hypostase-promesse.mp4' },
    @{ Composition = 'Teaser03Consanguinite';   File = 'teaser-03-consanguinite.mp4' },
    @{ Composition = 'Teaser04CroyanceJesus';   File = 'teaser-04-croyance-sur-jesus.mp4' },
    @{ Composition = 'Teaser05PointBascule';    File = 'teaser-05-point-de-bascule.mp4' },
    @{ Composition = 'Teaser06Enjeu';           File = 'teaser-06-enjeu-attribution-enfant.mp4' }
)

foreach ($job in $jobs) {
    $outputPath = Join-Path $outputDir $job.File

    Write-Host ""
    Write-Host "Rendu final : $($job.Composition)" -ForegroundColor Cyan
    Write-Host "Fichier : $outputPath"

    & npx.cmd remotion render src/index.ts $job.Composition $outputPath --codec=h264 --crf=18 --concurrency=2

    if ($LASTEXITCODE -ne 0) {
        throw "Échec du rendu de $($job.Composition). Code de sortie : $LASTEXITCODE"
    }
}

Write-Host ""
Write-Host "Les six teasers finaux ont été rendus dans :" -ForegroundColor Green
Write-Host $outputDir
