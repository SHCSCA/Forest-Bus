# 由项目台词生成临时报站音频。默认使用 Windows 本机普通话音色。
param(
  [string]$Ffmpeg = 'ffmpeg',
  [string]$Voice = 'Microsoft Kangkang',
  [ValidateRange(-10, 10)][int]$Rate = 3
)

$ErrorActionPreference = 'Stop'
$sourceRoot = Split-Path -Parent $PSScriptRoot
$voiceAssets = Join-Path $sourceRoot 'assets\voice-dongbei'
$durationPath = Join-Path $PSScriptRoot 'dongbei-durations.json'
$tempRoot = [System.IO.Path]::GetFullPath([System.IO.Path]::GetTempPath())
$audioTemp = Join-Path $tempRoot ('forestbus-dongbei-' + [Guid]::NewGuid().ToString('N'))

Add-Type -AssemblyName System.Speech
$speaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
New-Item -Path $audioTemp -ItemType Directory | Out-Null
Push-Location -LiteralPath $sourceRoot
try {
  $table = & node --input-type=module -e "import {dongbeiVoiceText} from './src/voice-ext.mjs'; console.log(JSON.stringify(dongbeiVoiceText));"
  if ($LASTEXITCODE -ne 0) { throw '无法读取方言报站台词。' }
  $lines = ($table -join "`n") | ConvertFrom-Json
  if (@($lines.PSObject.Properties).Count -ne 18) { throw '方言包应包含 18 条台词。' }

  $speaker.SelectVoice($Voice)
  $speaker.Rate = $Rate
  $speaker.Volume = 100
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(
    24000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
    [System.Speech.AudioFormat.AudioChannel]::Mono
  )
  $durations = [ordered]@{}
  $filter = 'highpass=f=75,lowpass=f=10400,volume=2dB,alimiter=limit=0.82:attack=5:release=60:level=false,afade=t=in:st=0:d=0.008'
  foreach ($line in $lines.PSObject.Properties) {
    if ($line.Name -notmatch '^[a-z]+$' -or [string]::IsNullOrWhiteSpace($line.Value)) { throw '方言报站条目无效。' }
    $wav = Join-Path $audioTemp ($line.Name + '.wav')
    $mp3 = Join-Path $audioTemp ($line.Name + '.mp3')
    $pcm = Join-Path $audioTemp ($line.Name + '.pcm')
    $speaker.SetOutputToWaveFile($wav, $format)
    $speaker.Speak([string]$line.Value)
    $speaker.SetOutputToNull()

    & $Ffmpeg -hide_banner -nostdin -loglevel error -y -i $wav -af $filter -ac 1 -ar 24000 -b:a 24k -codec:a libmp3lame -metadata "title=dongbei-station/$($line.Name)" $mp3
    if ($LASTEXITCODE -ne 0) { throw "转码失败 $($line.Name)" }
    & $Ffmpeg -hide_banner -nostdin -loglevel error -y -i $mp3 -ac 1 -ar 24000 -f s16le $pcm
    if ($LASTEXITCODE -ne 0) { throw "无法校验音频时长 $($line.Name)" }
    $ms = [int][Math]::Round((Get-Item -LiteralPath $pcm).Length / 48.0)
    if ($ms -lt 650 -or $ms -gt 8000) { throw "音频时长异常 $($line.Name) $ms ms" }
    $durations[$line.Name] = $ms
  }

  New-Item -Path $voiceAssets -ItemType Directory -Force | Out-Null
  foreach ($key in $durations.Keys) {
    Copy-Item -LiteralPath (Join-Path $audioTemp ($key + '.mp3')) -Destination (Join-Path $voiceAssets ($key + '.mp3')) -Force
  }
  $json = ($durations | ConvertTo-Json) + "`n"
  [System.IO.File]::WriteAllText($durationPath, $json, [System.Text.UTF8Encoding]::new($false))
  Get-ChildItem -LiteralPath $voiceAssets -Filter '*.mp3' | Measure-Object -Property Length -Sum
} finally {
  Pop-Location
  $speaker.Dispose()
  $resolvedAudioTemp = (Resolve-Path -LiteralPath $audioTemp).Path
  if ($resolvedAudioTemp -eq $audioTemp -and (Split-Path -Parent $resolvedAudioTemp) -eq $tempRoot.TrimEnd('\') -and (Split-Path -Leaf $resolvedAudioTemp) -match '^forestbus-dongbei-[0-9a-f]{32}$') {
    Remove-Item -LiteralPath $resolvedAudioTemp -Recurse -Force
  }
}
