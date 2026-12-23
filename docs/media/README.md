# docs/media: the clip for the first screen (#164, #240)

Section 2 of the homepage ("See it follow the sound.") shows one clip from the
app, with the music it was drawn from. Until it lands, a poster placeholder
stands in. Drop `echolume-clip.mp4` and `echolume-clip-poster.jpg` into this
folder and the placeholder is swapped for the real `<video>` (the template is
already in `index.html` as an HTML comment right above the clip section).

## One take gives you everything

In Live, the space bar randomises the whole look (scene, theme and knobs). One
recording of about two minutes, with a tap every six seconds, gives both the
clip and fresh scene stills in different colours, so the stills stop looking
alike.

1. Install BlackHole (2ch). In Audio MIDI Setup, make a Multi-Output Device with your speakers and BlackHole, so you can hear it while it records.
2. Play `docs/audio/echolume-loop-120s.wav` out to that Multi-Output Device. It is two minutes of the exact loop the site's hero draws from (124 BPM).
3. In Echolume's Setup, set the input to BlackHole 2ch, pick a scene, and hit Ready.
4. Record the Echolume window with QuickTime ("New Screen Recording") or OBS, with the audio source set to BlackHole so the music is on the track. Tap the space bar about every six seconds for roughly two minutes.
5. Line the recording up with the audio on a kick drum (the beats make the offset easy to see), then export.

## What to drop in

- `docs/media/echolume-clip.mp4`: the clip, trimmed to about 30 to 40 seconds, H.264, with sound, 960×540 or larger (16:9).
- `docs/media/echolume-clip-poster.jpg`: one still frame from the clip, same aspect, for the poster before play.
- `docs/images/scenes/scene-<name>.png`: replace any of the ten stills with a frame from the take (640×400). The scenes you do not capture keep their current image.
- `docs/screenshots/setup.jpg`: replace with a fresh Setup capture that shows all ten themes (the current one shows six), around 1600×1000.
- `docs/screenshots/visual-neon-ring.jpg` and `visual-plasma.jpg`: the two Live frames in the window tour are old and miss the Record button. Replace them with fresh 1.3.0 frames if you want them current.

Tap in different directions: Wireframe Burst, Ridgeline and Spectrum Ring read
clearly at clip size, and the warmer themes (Summer, Sunset, Acid, Neon Lines)
give the stills the colour range they are missing today.
