# docs/media — the clip for the first screen (#164, #240)

Section 2 of the homepage ("See it follow the sound.") shows one clip from the
app, with the music it was drawn from. Until it lands, a poster placeholder
stands in. Drop the two files named below into this folder and the placeholder
is swapped for the real `<video>` (the template is already in `index.html` as an
HTML comment right above the clip section).

## Files to produce

- `echolume-clip.mp4` — one clip from the app, about 30 to 40 seconds, H.264, with sound, 960×540 or larger (16:9).
- `echolume-clip-poster.jpg` — one still frame from the clip, same aspect, for the poster before play.

## How to record it (the picture and the music together)

Echolume's own recorder writes silent video, so capture the screen and the
sound together instead, and drive the app with the site's own loop so the
picture matches the music.

1. Install BlackHole (2ch) if it is not already there.
2. In Audio MIDI Setup, make a Multi-Output Device with your speakers and BlackHole, so you can hear it while it records.
3. Play `docs/audio/echolume-loop-60s.wav` out to that Multi-Output Device (it is the exact loop the site's hero draws from, eight bars of the 7.7 s loop).
4. In Echolume's Setup, set the input to BlackHole 2ch, pick a scene and theme, and hit Ready.
5. Record the Echolume window with QuickTime ("New Screen Recording") or OBS, with the audio source set to BlackHole so the music is on the track.
6. Trim to about 30 to 40 seconds, export as H.264 `.mp4`, and save it here as `echolume-clip.mp4`.
7. Export one frame as `echolume-clip-poster.jpg` and save it here too.

Tip: the loop is 124 BPM. Wireframe Burst or Spectrum Ring read clearly at this
size, and Ridgeline fills the frame well.

## While you are at it: the Setup capture (#240)

`docs/screenshots/setup.jpg` still shows six themes. Replace it with a fresh
Setup capture that shows all ten themes (same framing, PNG or JPG, around
1600×1000), so every capture on the page shows the shipped version.
