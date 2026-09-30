# Placeholder voices for the landing "one more thing" conversation (lib/landing/one-more-thing.ts).
# Needs: python -m pip install --user edge-tts
# Doud (Brian Multilingual) and You (Ava) are two distinct natural voices at neutral delivery;
# the feeling lives in the words. Brian was picked by a speech to text check (cleanest pronunciation).
# Spoken text spells Doud the way it sounds ("Dude"); the on-screen copy keeps "Doud".
# Keep each line equal to OMT_LINES spoken + omtProsodyFlags(prosody) (tests/unit/one-more-thing.test.ts checks).
# -Engine kokoro uses local Kokoro instead (scripts/kokoro-say.py; rate only, no pitch or volume).
# Replace any public/landing/doud-voice/<id>.mp3 with a real recording, same name.
param(
  [ValidateSet("edge", "kokoro")]
  [string]$Engine = "edge",
  [string]$DoudVoice = "",
  [string]$YouVoice = "",
  [ValidateSet("all", "doud", "you")]
  [string]$Speaker = "all",
  [string]$KokoroModelDir = (Join-Path $env:LOCALAPPDATA "esi-voice\kokoro-model")
)

if (-not $DoudVoice) { $DoudVoice = if ($Engine -eq "kokoro") { "am_puck" } else { "en-US-BrianMultilingualNeural" } }
if (-not $YouVoice) { $YouVoice = if ($Engine -eq "kokoro") { "af_heart" } else { "en-US-AvaNeural" } }

$lines = @(
  @{ id = "one-more"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Oh, one more thing..." },
  @{ id = "hey"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Hey Dude!" },
  @{ id = "help"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Hey! What can I help you with today?" },
  @{ id = "stuck"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "I'm stuck. This roof just feels flat." },
  @{ id = "lift"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Hmm... What if we lift one side?" },
  @{ id = "dip"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "I don't love that. That kills the look. It should dip." },
  @{ id = "yours"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Fair. Your dip, then. I'll keep the slope handy." },
  @{ id = "drape"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Can it drape more? Like fabric on a dress?" },
  @{ id = "ahead"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Go for it. Your first curve is safe right here." },
  @{ id = "scared"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Will it even stand up? I'm a little scared." },
  @{ id = "check"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Only one way to know. Let's check." },
  @{ id = "failed"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Wait. It failed? I broke it." },
  @{ id = "changed"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "You didn't break it. The deeper drape doubled the load." },
  @{ id = "back"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Can we go back to the one that worked?" },
  @{ id = "found"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Right here. Nothing's lost." },
  @{ id = "relief"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Okay. Okay, good." },
  @{ id = "cables"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Want to try the drape again, with cables holding it up?" },
  @{ id = "try"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Yes. Try that." },
  @{ id = "eco"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Hang on. Is this environmentally okay? That's a lot of steel." },
  @{ id = "carbon"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Honestly? The steel is 18 tonnes of carbon. Timber or thinner fabric would cut it." },
  @{ id = "timber"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Not the fabric. That's the whole look. Timber." },
  @{ id = "holds"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Timber it is, and it holds. I kept the fabric idea, just in case." },
  @{ id = "client"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Oh god, the client's tomorrow. They'll ask why the roof changed." },
  @{ id = "where"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Easy. Here's exactly where it happened." },
  @{ id = "render"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Okay. And I need it in the renderer tonight." },
  @{ id = "coming"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "New tool? Sure. I'm coming with you." },
  @{ id = "cut"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "And the shop wants cut files. Of course they do." },
  @{ id = "ready"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Same drawing. Ready to cut." },
  @{ id = "tomorrow"; speaker = "you"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "Thanks, Dude. Really. Same time tomorrow?" },
  @{ id = "bye"; speaker = "doud"; rate = "+0%"; pitch = "+0Hz"; volume = "+0%"; spoken = "I'll be here. Bring the next idea." }
)

$out = Join-Path $PSScriptRoot "..\public\landing\doud-voice"
New-Item -ItemType Directory -Force -Path $out | Out-Null

$keep = @{}
foreach ($line in $lines) {
  if ($line.spoken -match "\bDoud\b") { throw "Spoken text must say Dude, not Doud: $($line.id)" }
  $voice = if ($line.speaker -eq "you") { $YouVoice } else { $DoudVoice }
  $file = Join-Path $out "$($line.id).mp3"
  $keep["$($line.id).mp3"] = $true
  if ($Speaker -ne "all" -and $line.speaker -ne $Speaker) { continue }
  for ($try = 1; $try -le 3; $try++) {
    if ($Engine -eq "kokoro") {
      $speed = 1 + [int]($line.rate -replace '[%+]', '') / 100
      python (Join-Path $PSScriptRoot "kokoro-say.py") --model-dir $KokoroModelDir --voice $voice --speed $speed --text $line.spoken --out $file
    } else {
      python -m edge_tts --voice $voice "--rate=$($line.rate)" "--pitch=$($line.pitch)" "--volume=$($line.volume)" --text $line.spoken --write-media $file
    }
    if ($LASTEXITCODE -eq 0 -and (Test-Path $file) -and (Get-Item $file).Length -gt 0) { break }
    if ($try -eq 3) { throw "$Engine failed for $($line.id)" }
    Start-Sleep -Seconds 2
  }
  Write-Output "$($line.id).mp3 [$Engine $voice $($line.rate) $($line.pitch) $($line.volume)] $($line.spoken)"
}

Get-ChildItem $out -Filter *.mp3 | Where-Object { -not $keep.ContainsKey($_.Name) } | ForEach-Object {
  Remove-Item $_.FullName
  Write-Output "removed $($_.Name)"
}
