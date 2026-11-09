[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [string]$SelectionConfig
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

$configPath = if ([IO.Path]::IsPathRooted($SelectionConfig)) {
    $SelectionConfig
} else {
    Join-Path $projectRoot $SelectionConfig
}
if (-not (Test-Path -LiteralPath $configPath -PathType Leaf)) {
    throw "Fichier de sélection introuvable : $configPath"
}
$config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json

function Resolve-ProjectPath([string]$Value) {
    if ([string]::IsNullOrWhiteSpace($Value)) {
        throw 'Un chemin requis est vide dans le fichier de sélection.'
    }
    if ([IO.Path]::IsPathRooted($Value)) { return [IO.Path]::GetFullPath($Value) }
    return [IO.Path]::GetFullPath((Join-Path $projectRoot $Value))
}
function Format-FFNumber([double]$Value) {
    return $Value.ToString('0.###', [Globalization.CultureInfo]::InvariantCulture)
}

$seriesId = [string]$config.seriesId
if (-not [string]::IsNullOrWhiteSpace($seriesId) -and $seriesId -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$') {
    throw "Identifiant de série invalide : '$seriesId'."
}

$source = Resolve-ProjectPath ([string]$config.sourceAudio)
if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {
    throw "Audio source introuvable : $source"
}

# Si outputDirectory n'est pas précisé, le dossier de sortie est automatiquement
# propre à la série. Les anciens fichiers de sélection avec outputDirectory
# explicite restent compatibles.
if (-not [string]::IsNullOrWhiteSpace([string]$config.outputDirectory)) {
    $outputDir = Resolve-ProjectPath ([string]$config.outputDirectory)
} elseif (-not [string]::IsNullOrWhiteSpace($seriesId)) {
    $outputDir = Resolve-ProjectPath ("public/audio/series/$seriesId/teasers")
} else {
    throw 'Indique outputDirectory ou seriesId dans le fichier JSON de sélection.'
}

$ffmpegCommand = Get-Command ffmpeg -ErrorAction SilentlyContinue
if (-not $ffmpegCommand) {
    throw 'ffmpeg est introuvable dans le PATH.'
}
$ffmpeg = $ffmpegCommand.Source
$ffprobeCommand = Get-Command ffprobe -ErrorAction SilentlyContinue
if (-not $ffprobeCommand) {
    throw 'ffprobe est introuvable dans le PATH ; il est nécessaire pour vérifier les bornes des extraits.'
}
$ffprobe = $ffprobeCommand.Source

$speed = [double]$config.speed
$fadeDuration = if ($null -ne $config.fadeDuration) { [double]$config.fadeDuration } else { 0.25 }
if ($speed -lt 0.5 -or $speed -gt 2.0) {
    throw 'La vitesse doit être comprise entre 0,5 et 2,0 pour ce script.'
}
if ($fadeDuration -lt 0) {
    throw 'fadeDuration ne peut pas être négatif.'
}
if (-not $config.clips -or $config.clips.Count -eq 0) {
    throw 'Le fichier JSON ne contient aucun extrait dans clips. Ajoute au moins un extrait avant de lancer le script.'
}

$durationOutput = & $ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $source
if ($LASTEXITCODE -ne 0) {
    throw "Impossible de lire la durée de l'audio source : $source"
}
try {
    $sourceDuration = [double]::Parse([string]$durationOutput, [Globalization.CultureInfo]::InvariantCulture)
} catch {
    throw "Durée audio illisible : '$durationOutput'"
}
if ($sourceDuration -le 0) {
    throw 'La durée de l’audio source est nulle ou invalide.'
}

$names = @{}
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
Write-Host "Série : $(if ($seriesId) { $seriesId } else { '(non renseignée)' })"
Write-Host "Source : $source"
Write-Host "Durée source : $(Format-FFNumber $sourceDuration) s"
Write-Host "Sortie : $outputDir"
Write-Host "Vitesse : $(Format-FFNumber $speed)x"

foreach ($clip in $config.clips) {
    $name = [string]$clip.name
    if ([string]::IsNullOrWhiteSpace($name) -or $name -notmatch '^[A-Za-z0-9._-]+$') {
        throw "Nom de fichier invalide pour un extrait : '$name'"
    }
    if ($names.ContainsKey($name)) {
        throw "Nom d'extrait dupliqué : '$name'"
    }
    $names[$name] = $true

    $start = [double]$clip.start
    $end = [double]$clip.end
    if ($start -lt 0 -or $end -le $start -or $end -gt ($sourceDuration + 0.02)) {
        throw "Bornes invalides pour l'extrait $name : début=$start, fin=$end, durée source=$sourceDuration."
    }

    $sourceClipDuration = $end - $start
    $outputDuration = $sourceClipDuration / $speed
    $effectiveFade = [Math]::Min($fadeDuration, $outputDuration)
    $fadeStart = [Math]::Max(0, $outputDuration - $effectiveFade)
    $speedText = Format-FFNumber $speed
    $filter = "atempo=$speedText"

    if ($null -ne $clip.muffleAt) {
        $muffleAt = [double]$clip.muffleAt
        if ($muffleAt -lt $start -or $muffleAt -gt $end) {
            throw "muffleAt hors de l'extrait $name."
        }
        $muffleOutputTime = ($muffleAt - $start) / $speed
        $filter += ",lowpass=f=1100:enable='gte(t,$(Format-FFNumber $muffleOutputTime))'"
    }
    if ($effectiveFade -gt 0) {
        $filter += ",afade=t=out:st=$(Format-FFNumber $fadeStart):d=$(Format-FFNumber $effectiveFade)"
    }

    $startArg = Format-FFNumber $start
    $durationArg = Format-FFNumber $sourceClipDuration
    $output = Join-Path $outputDir ($name + '.wav')
    $temporaryOutput = Join-Path $outputDir ($name + '.partial.wav')
    if (Test-Path -LiteralPath $temporaryOutput) {
        Remove-Item -LiteralPath $temporaryOutput -Force
    }

    Write-Host "`nCréation : $name"
    Write-Host "  Source : $startArg s pendant $durationArg s"
    Write-Host "  Sortie attendue : $(Format-FFNumber $outputDuration) s à ${speedText}x"

    & $ffmpeg -hide_banner -y -ss $startArg -t $durationArg -i $source -map '0:a:0' -vn -af $filter -ar 48000 -ac 2 -c:a pcm_s16le $temporaryOutput
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $temporaryOutput -PathType Leaf)) {
        throw "Échec FFmpeg pour $name (code $LASTEXITCODE)."
    }
    Move-Item -LiteralPath $temporaryOutput -Destination $output -Force

    $actualDuration = & $ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $output
    if ($LASTEXITCODE -ne 0) {
        throw "Le fichier $output a été créé, mais sa durée n'a pas pu être vérifiée."
    }
    Write-Host "  Durée constatée : $actualDuration s"
}

Write-Host "`nTerminé. Fichiers audio créés dans : $outputDir" -ForegroundColor Green
