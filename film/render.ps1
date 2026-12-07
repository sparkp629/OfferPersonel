param(
    [Parameter(Mandatory)][string]$Voice,
    [Parameter(Mandatory)][string]$Output
)
$ErrorActionPreference = 'Stop'
function Run($Program, $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with $LASTEXITCODE" }
}
$voicePath = (Resolve-Path -LiteralPath $Voice).Path
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
Push-Location (Split-Path $PSScriptRoot)
try {
    Run python @('film/animate.py')
    Run python @('film/sound.py', $voicePath)
    if (Test-Path film/blender.py) {
        $env:FILM_BLENDER_OUTPUT = Join-Path $PWD 'out/film-blender.mp4'
        Run blender @('-b','-noaudio','--factory-startup','--python-exit-code','1','-P','film/blender.py')
        $video = $env:FILM_BLENDER_OUTPUT
    } elseif (Test-Path film/remotion.tsx) {
        foreach ($shot in (Get-Content -Raw film/timeline.json | ConvertFrom-Json)) {
            $folder = "out/film-frames/$($shot.id)"
            New-Item -Force -ItemType Directory $folder | Out-Null
            Run ffmpeg @('-loglevel','error','-y','-i',"out/film/$($shot.id).mp4",'-q:v','2',"$folder/%04d.jpg")
        }
        $video = 'out/film-remotion.mp4'
        Run node_modules/.bin/remotion.cmd @('render','film/remotion.tsx','Film',$video,'--public-dir=out/film-frames','--concurrency=2','--crf=17','--x264-preset=veryfast')
    } else {
        throw 'Select production/remotion or production/blender to render the film.'
    }
    Run ffmpeg @('-loglevel','error','-y','-i',$video,'-i','out/film-audio/mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',$destination)
} finally { Pop-Location }

