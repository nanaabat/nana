# Generate product CAD stills via Higgsfield.
# Domains: Echo=airplanes, Orwrd=fashion, Inum=gaming, Mist=mix. Color lives in the image.
$ErrorActionPreference = "Continue"
$root = "c:\Users\Owner\OneDrive - Harvard University\nana\new\esi\public\product"

$jobs = @(
  # Echo — airplane CAD chronicle
  @{ path = "echo\hero.png"; prompt = "Dark Rhino CAD viewport filling the frame, colorful commercial airplane airframe wireframe and shaded surfaces with blue white livery accents, glowing history timeline of past versions along the bottom, rich product color in the aircraft itself, premium marketing still, no people, no logos, no gibberish UI text" },
  @{ path = "echo\capture.png"; prompt = "Dark CAD software viewport full frame, jet wing and fuselage mid-edit with teal and silver materials, subtle auto-save pulse and moment markers on a side history rail, color in the airplane design, black UI chrome, premium product still, no people no logos" },
  @{ path = "echo\ooo.png"; prompt = "Dark CAD viewport with a detailed airplane chassis, soft glowing memory nodes near the model, OOO vault chronicle feel, aircraft painted with vivid airline colors, black studio background, product still, no people no logos" },
  @{ path = "echo\return.png"; prompt = "Dark CAD viewport restoring an earlier airplane design checkpoint, dial scrub feel, Tuesday version highlighted, wireframe jet landing into place with warm cabin lighting color, premium product still, no people no logos" },
  @{ path = "echo\mist.png"; prompt = "Dark CAD viewport shared by two cursors on the same airplane model, live collaboration, soft mist glow between avatars A and Y, colorful airframe materials, same file same vault, product still, no people faces, no logos" },
  @{ path = "echo\line.png"; prompt = "Dark CAD viewport showing a clean chronicle line of airplane design versions from past to present, ordered checkpoints, wireframe jet with blue accent panels, premium product still, no people no logos" },

  # Orwrd — fashion / clothes CAD
  @{ path = "orwrd\build.png"; prompt = "Dark fashion CAD / CLO3D style viewport filling the frame, elegant dress garment pattern and 3D draped fabric in rich jewel tones, building the next silhouette, color in the clothing materials, premium product marketing still, no people faces, no logos, no gibberish text" },
  @{ path = "orwrd\present.png"; prompt = "Dark apparel design CAD viewport, current clothing silhouette on a mannequin form, fabric panels in terracotta and cream, inherit the present look, color lives in the garment, black UI, product still, no faces no logos" },
  @{ path = "orwrd\model.png"; prompt = "Dark fashion CAD viewport, tailored jacket and pattern pieces, Echo plus Orwrd model chips aiming forward, vivid fabric color and stitching detail, memory pointed to the future, product still, no people faces no logos" },
  @{ path = "orwrd\suggest.png"; prompt = "Dark clothing CAD viewport with OOO autocomplete suggestions ghosting a next sleeve or collar option, dress form with saturated fabric color, soft suggestion overlays, premium product still, no faces no logos" },
  @{ path = "orwrd\fork.png"; prompt = "Dark fashion CAD viewport forking two clothing design explorations side by side, one dress look vs another, rich textile colors, rejoin or fork branches, product still, no people faces no logos" },

  # Inum — gaming CAD / assets
  @{ path = "inum\hero.png"; prompt = "Dark game art CAD multiverse UI filling the frame, same gaming controller and character mesh project across Maya Blender Unity panes linked together, neon accent colors on the game asset, no export dialogs, premium product still, no people no logos" },
  @{ path = "inum\handoff.png"; prompt = "Dark game pipeline UI showing .fbx .blend .psd file flow around one colorful game controller and prop mesh on one vault timeline, stop the export loop, vivid gaming materials, product marketing still, no people no logos" },
  @{ path = "inum\multiverse.png"; prompt = "Split dark CAD universes: left 3D game character mesh with armor color, right 2D concept art of same hero, linked by a soft bridge, many universes one gaming project, product still, no people photos no logos" },
  @{ path = "inum\restore.png"; prompt = "Dark game asset CAD viewport restoring a healthy mesh checkpoint, broken low-poly version fading, good high-detail colorful game prop landing, product still, no people no logos" },

  # Mist — collaboration across airplane, fashion, gaming
  @{ path = "mist\hero.png"; prompt = "Dark CAD viewport live collaboration on one shared airplane file, two presence indicators, soft mist atmosphere, colorful airframe, same window updates instantly, product still, no people faces, no logos" },
  @{ path = "mist\same-file.png"; prompt = "Dark CAD viewport, one shared jet wing model, two live cursors editing the same airframe, Echo moment sync, vivid panel colors, product still, no people faces, no logos" },
  @{ path = "mist\ooo.png"; prompt = "Dark CAD collaboration system visualization, fashion garment dress form with OOO presence memory nodes, shared vault energy, rich fabric color, product still, no people faces, no logos" },
  @{ path = "mist\review.png"; prompt = "Dark fashion CAD viewport with review comments pinned to a clothing checkpoint moment, feedback on the garment itself, colorful textile, product still, no people faces, no logos" },
  @{ path = "mist\together.png"; prompt = "Dark game asset CAD viewport team branching a colorful gaming prop mesh together then merging, Mist collaboration, neon gaming materials, product still, no people faces, no logos" }
)

foreach ($j in $jobs) {
  $out = Join-Path $root $j.path
  Write-Output "GEN $($j.path)"
  $url = higgsfield generate create z_image --prompt $j.prompt --aspect_ratio 16:9 --wait 2>&1 | Out-String
  Write-Output $url.Trim()
  if ($url -match 'https://\S+\.png') {
    $u = $Matches[0].TrimEnd('.,)`"')
    New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
    Invoke-WebRequest -Uri $u -OutFile $out
    Write-Output "SAVED $($j.path) $((Get-Item $out).Length)"
  } else {
    Write-Output "FAIL $($j.path)"
  }
  Start-Sleep -Seconds 2
}
Write-Output "DONE"
Get-ChildItem $root -Recurse -File | Where-Object { $_.DirectoryName -match 'echo|orwrd|inum|mist$' } | Format-Table Name, Length, Directory -AutoSize
