# Echolume — Development, build, test and release

Operational notes for building, testing and shipping Echolume. The design and
type contracts live in [`ARCHITECTURE.md`](ARCHITECTURE.md); this file is the
"how do I actually build and ship it" companion. Everything here was verified
against the code in this repo, but build settings drift, so re-check a line
against `echolume.xcodeproj/project.pbxproj` before leaning on it.

## Building locally

- **The Metal toolchain is a separate component.** A fresh machine (or a fresh
  Xcode version) fails `CompileMetalFile` with "cannot execute tool 'metal' due
  to missing Metal Toolchain". Install it once per Xcode:
  `xcodebuild -downloadComponent MetalToolchain` (several hundred MB).
- **Swift 5 language mode.** `SWIFT_VERSION = 5.0` across all targets. CI's Xcode
  can be older than your local one, so code that compiles on your machine can
  still fail CI. A known shape: a `nonisolated` modifier on a *type* declaration
  has compiled locally and failed in CI. Build with `xcodebuild` against the
  `echolume` scheme before pushing rather than trusting a local compile.
- **Pin every new target to the app's platform.** All targets use
  `MACOSX_DEPLOYMENT_TARGET = 14.0`, `SDKROOT = macosx`,
  `SUPPORTED_PLATFORMS = macosx`. A new Xcode-generated target (the AUv3
  extension was one) inherits your local Xcode's newer defaults (a future
  deployment target, `SDKROOT = auto`, extra platforms like iphoneos/xros),
  which CI cannot build. Set the four values above on any new target.

## Entitlements (there is no `.entitlements` file)

Capabilities come from **build settings** in `project.pbxproj`, not a tracked
`.entitlements` file. Xcode generates the entitlements at sign time. Do not go
looking for a missing file: to see the real entitlements, archive Release and
inspect the signed binary with `codesign -d --entitlements :- <path>`.

Host app (`echolume`):

- `ENABLE_APP_SANDBOX = YES` → app-sandbox
- `ENABLE_RESOURCE_ACCESS_AUDIO_INPUT = YES` → device.audio-input
- `ENABLE_OUTGOING_NETWORK_CONNECTIONS = YES` → network.client
- `ENABLE_INCOMING_NETWORK_CONNECTIONS = YES` → network.server
- `ENABLE_FILE_ACCESS_MOVIES_FOLDER = readwrite` → Movies read/write (the video
  recorder writes an `.mp4` to the real `~/Movies`)

AUv3 plugin (`EcholumeAudioTap`):

- `ENABLE_APP_SANDBOX = YES` → app-sandbox
- `ENABLE_OUTGOING_NETWORK_CONNECTIONS = YES` → network.client
- `ENABLE_USER_SELECTED_FILES = readonly` → files.user-selected.read-only
- No incoming connections: the plugin deliberately has **no** network.server.

### Why network.server must stay

The bundled AUv3 plugin analyses the DAW track and sends the result to the host
over OSC (UDP) on the loopback address. The host **listens** for those packets,
so the host needs the server (incoming) entitlement; the plugin only sends, so
it needs the client (outgoing) entitlement. Apple queried the host's
`network.server` during review (App Review guideline 2.4.5) and accepted a
written explanation of this loopback design, with no binary change. Do not
remove `ENABLE_INCOMING_NETWORK_CONNECTIONS` / network.server; the plugin route
stops working and review questions it again.

`device.audio-input` covers every audio input (built-in mic, USB interfaces,
aggregate devices); macOS files them all under the "Microphone" privacy prompt,
which is why the app asks for microphone access even for a line input.

## Testing

- **Unit tests run in CI and locally.**
  `xcodebuild test -project echolume.xcodeproj -scheme echolume -destination 'platform=macOS' -only-testing:echolumeTests`
- **UI tests are not in CI; run them locally** before touching the menu bar or
  the scene graph: `-only-testing:echolumeUITests`.
- **The menu bar item is AppKit on purpose.** A SwiftUI `MenuBarExtra` in the
  scene graph makes XCUITest fail to launch ("Application has not loaded
  accessibility"), and it cannot be conditionally removed (an `if` around a
  `MenuBarExtra` in a `@SceneBuilder` crashes the compiler). So the menu bar
  item is an `NSStatusItem` (`MenuBarController`) created from `AppModel` and
  skipped when the environment variable `ECHOLUME_UITEST == "1"` (the UI tests
  set it through `launchEnvironment`).
- **GUI automation is unreliable.** SwiftUI sheet contents are not in the macOS
  accessibility tree, and hover / mouse-reveal behaviour needs a real mouse
  (synthetic mouse events are dropped without an accessibility grant). Prefer
  unit tests plus a manual click-through for GUI work.

## Driving the app with audio (scene and shader work)

Echolume reads audio **inputs** only, so to test a scene you either feed it real
audio through a loopback device or inject analysis over OSC.

- **Real audio, silently:** play into [BlackHole](https://existential.audio/blackhole/)
  (e.g. `say -a "BlackHole 2ch" "..."`), then point the app's input at BlackHole
  in Setup. CoreAudio device IDs change between boots, so enumerate them fresh.
- **Inject analysis over OSC:** the host handles
  `/echolume/audio/{level,low,mid,high,bpm,spectrum}` in
  `AppModel.handlePluginAudio` (`spectrum` carries 64 floats). Send OSC/UDP to
  the port set in Setup (9000 by default); OSC input must be enabled there (the
  setting persists). Any `/echolume/audio/*` packet marks the plugin as
  "driving" and suppresses the local input's bands until it times out.
- **Drive the look over OSC too:** `/echolume/{scene,theme,shape,knob/*,randomize}`.
  Send `randomize` **before** setting a specific look, since randomize scrambles
  scene and shape.
- Check the **Signal** indicator and level meter on the Setup screen before
  blaming a shader. Theme, scene and shape persist across launches, so a "wrong"
  look is often just stale settings.

## The marketing site (`docs/`)

Served from `docs/` via GitHub Pages at <https://echolume.iamjarl.com> (the
`docs/CNAME`); a push to `main` that changes `docs/` redeploys in about a minute.

**A paused canvas is not a dead canvas.** The hero animation uses
`requestAnimationFrame`, which the browser pauses whenever the tab is hidden
(`document.hidden === true`). Headless browsers, screenshot services, link-
preview and social-card renderers all run as hidden/background pages, so they
capture a static frame no matter how long they wait. Two automated reviews once
concluded from exactly that evidence that the hero was broken; it was not. Before
claiming the canvas is dead, inject your own `requestAnimationFrame` loop and
count its ticks: zero ticks means the environment is paused and the observation
says nothing. Also check `window.innerWidth` is not 0 (a 0-width pane collapses
the layout). A poster image sits behind the canvas so paused contexts show a
real captured frame rather than black.

## Releasing to the Mac App Store

- **Pull requests** are gated by GitHub Actions
  ([`.github/workflows/build.yml`](../.github/workflows/build.yml)): Lint
  (SwiftLint; warnings are non-blocking, errors fail), Build (app plus the AUv3
  scheme on its own, to catch the plugin target drifting off the app's
  deployment target/SDK), and the unit-test job. All three must pass before
  merge.
- **Release builds go through Xcode Cloud from the `release` branch**, configured
  in App Store Connect rather than in this repo. Shipping is: merge `main` into
  `release` and push `release`; Xcode Cloud archives and delivers to App Store
  Connect. `release` is owner-gated (see `AGENTS.md`).
- **Build numbers only ever go up.** A new upload's `CURRENT_PROJECT_VERSION`
  must be **higher than the latest build App Store Connect has already
  accepted**; ASC rejects a duplicate number. Xcode Cloud stamps its own
  incrementing number, which can jump ahead of the repo. Bump the app **and** the
  `EcholumeAudioTap` plugin together: they must share the same
  `CURRENT_PROJECT_VERSION` and `MARKETING_VERSION`, or validation warns about a
  version mismatch between the app and its extension.
- **Crash reports** come from Apple's built-in reporting (no third-party SDK in
  the shipped app as of this writing). Read them symbolicated in Xcode →
  Window → Organizer → Crashes.
