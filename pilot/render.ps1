param([Parameter(Mandatory)][string]$Voice, [Parameter(Mandatory)][string]$Output)
$ErrorActionPreference = 'Stop'
function Run($Program, $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}
$voicePath = (Resolve-Path -LiteralPath $Voice).Path
$destination = [IO.Path]::GetFullPath($Output)
Push-Location (Split-Path $PSScriptRoot)
try {
    $edit = Get-Content pilot/edit.json -Raw | ConvertFrom-Json
    $cache = "out/pilot-" + [guid]::NewGuid().ToString('N')
    New-Item -ItemType Directory -Force "$cache/public" | Out-Null
    $start = 0
    foreach ($shot in $edit.shots) {
        $end = [int][math]::Round($shot.endSeconds * $edit.fps)
        $folder = "$cache/public/$($shot.name)"
        New-Item -ItemType Directory $folder | Out-Null
        Run ffmpeg @('-loglevel','error','-i',$shot.source,'-vf',"fps=$($edit.fps),tpad=stop_mode=clone:stop_duration=1",'-frames:v',($end-$start),'-q:v','2',"$folder/%04d.jpg")
        $start = $end
    }
    $env:PILOT_CACHE = (Resolve-Path $cache).Path
    if (Test-Path pilot/scene.py) {
        Run blender @('-b','--factory-startup','--python-exit-code','1','-P','pilot/scene.py')
        Run ffmpeg @('-loglevel','error','-framerate',$edit.fps,'-i',"$cache/render/%04d.jpg",'-c:v','libx264','-crf','17','-pix_fmt','yuv420p',"$cache/silent.mp4")
    } else {
        Run node_modules/.bin/remotion.cmd @('render','pilot/index.tsx','Opening',"$cache/silent.mp4","--public-dir=$cache/public",'--concurrency=2','--crf=17')
    }
    Run ffmpeg @('-loglevel','error','-y','-i',"$cache/silent.mp4",'-i',$voicePath,'-map','0:v','-map','1:a','-t',($start/$edit.fps).ToString([cultureinfo]::InvariantCulture),'-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',$destination)
} finally { Pop-Location }
