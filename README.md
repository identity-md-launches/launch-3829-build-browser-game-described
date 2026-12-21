# Tokies game template

A Vite + Three.js starting point for the browser games that launch on Tokies.
A game built on it runs in a sandboxed frame with no network, generates everything
it shows and plays in the browser, and works on keyboard and mouse, touch and controller.

One kit serves every kind of game. The brief of each job says which kind it is building
(an adventure, an arcade game, a joke game, a puzzle, a calm place, or whatever its
creator described) and with that how long a run is, how it ends and what it is scored on.

The sample game is Lamplight: a lamplighter crossing a fogbound ruin at night.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run build
```

`npm run build` first reads `src/game` the way the publisher will (`scan/check.mjs`) and
stops, naming the file, the line and the reason, if the publisher would refuse the source.
`npm run check` runs that reading alone. It takes a few seconds and uses no network.

## How it is split

- `src/platform/kit` is the platform kit. It owns the renderer, the frame loop, all
  input, the title, pause, settings, controls and end screens, the audio output and
  saved settings. It is read-only.
- `src/game` is the game: the world, the play, the look and the sound, plus
  `items.json`, the list of its items (empty for a new game). It is the only folder
  a build may change.
- `src/platform/kit/types.ts` is the contract between the two.
- `scan` is the publisher's reading of the source, for the build to run first. It is
  read-only, and the publisher runs its own copy whatever is here.
- `examples/items/src/game` is not part of any build. It holds the three files of the
  sample game that differ once it has items (`index.ts`, `robot.ts`, `items.json`),
  with every place items touch marked `ITEMS`, for a later items job to read. To run
  it, copy the three over `src/game`.

## Rules for anyone building on this

Read [TEMPLATE_RULES.md](TEMPLATE_RULES.md) first. In short:

- Change only `src/game/**`. Everything else is replaced with the original before
  the game is built and published, so edits elsewhere are thrown away.
- No asset files. Geometry, textures and sound are generated in code.
- No wallet access, no network requests, no links out, no storage, no new
  dependencies, no engine plumbing of its own. Games that try are rejected.
- The job's brief sets the shape of a run: how long it lasts, how it ends, and what
  happens to a player who does nothing. Where a brief says nothing, the shape is the
  sample's: 3D, a goal that can be won and lost, 3 to 8 minutes, and a player who does
  nothing loses within two minutes.
- A new game has no items: `src/game/items.json` is an empty list and nothing in
  the game is sold, locked or held back. Items (skins, perks, one paid continue)
  come only from a later items job, which is given the list. The host page sells
  them; the game only asks `kit.owns(id)` and handles `resume()`. The game is always
  fully playable with no item owned, and items never pay anything back.
- The source is read by machine before a game is shown: no page globals, no member
  looked up by a computed name, no `any`, no shader uniform set through
  `pass.uniforms` or `material.uniforms`, plain ASCII outside comments.
  TEMPLATE_RULES.md has the list, and `npm run build` runs the same reading.
- The game is scored for quality on the lines its brief names (for an adventure:
  world, play, feel, sound, presentation, fit) and must reach the bar on every one.

---

# Walk-in Organ

The game in `src/game` is **Walk-in Organ**: a pipe organ the size of a cathedral that you walk
around inside. The floor in front of the pipes is the pedalboard. Stand on a key and its pipe
sounds until you step off. The knobs on the two pillars are stops that change the voice. The
three wheels under the facade open drones. Holding Swell opens the swell box, and Latch keeps
notes sounding after you step off, so you can build chords by walking across keys. There is no
goal except to make something that sounds good. A recital ends at the blower lever behind the
start, or after five minutes when the title screen's Recital choice is "Five minutes". It has
no items: `src/game/items.json` is still `{ "items": [] }`.

Controls (from the kit): move with WASD, a stick or the touch stick. Look with the mouse,
IJKL, the right stick or by dragging. The actions are:

| Action | Name | Keyboard and mouse | Controller |
| --- | --- | --- | --- |
| primary | Swell (hold) | Left mouse button or F | Right trigger |
| secondary | Latch | Right mouse button or G | Left trigger |
| jump | Jump (re-strikes a key on landing) | Space | A |
| dash | Run | Shift | B |
| use | Pull (stops, valves, lever) | E | X |

| File | Contents |
| --- | --- |
| `index.ts` | Rules of a recital |
| `hall.ts` | The cathedral |
| `organ.ts` | The instrument |
| `sound.ts` | Web Audio organ, reverb, drones and effects |
| `notes.ts` | Keys, stops, valves and tunings |
| `harmony.ts` | Chord names |
| `overlay.ts`, `hudroom.ts` | HUD canvas |
| `motes.ts` | Dust |
| `textures.ts` | Canvas textures |

## Install, preview, rebuild

```bash
npm ci                 # install the locked dependencies
npm run dev            # live preview at the address Vite prints
npm run build          # source check (scan/check.mjs) then the production build into dist/
npx vite preview       # serve the built dist/ locally
```

The committed `dist/` is the static export. It uses relative asset URLs (`base: './'`), so it
works from any subpath. The root `index.html` is a protected platform file, so the share
metadata lives only in the export. After `npm run build`, these lines are added to the `<head>`
of `dist/index.html`, and the title is set to `Walk-in Organ`:

```html
<meta name="description" content="Walk-in Organ: walk around inside a pipe organ the size of a cathedral. Step on keys, pull stops and open valves to play it." />
<meta property="og:title" content="Walk-in Organ" />
<meta property="og:description" content="A cathedral pipe organ you play with your feet." />
<meta property="og:image" content="data:image/svg+xml,...(an inline SVG of six gold pipes on #120d14)" />
<meta property="og:type" content="website" />
<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,...(an inline SVG of four gold pipes)" />
```

Copy the exact values from the committed `dist/index.html`. Both images are inline SVG data
URIs, so no image file is added. Some link-preview crawlers do not render a data-URI
`og:image`.

## Validation (stage 1)

Commands that were run, and their results on the final source:

- `npx tsc --noEmit -p .`: no errors.
- `npm run build`: "source check: src/game is clean (11 files)", then Vite built `dist/`
  (`index.html`, one CSS file and one JS file of about 794 kB, 218 kB gzipped). Total `dist/`
  is about 800 KB.
- Browser play tests used Playwright 1.49 with headless Chromium and SwiftShader WebGL, against
  the built `dist/` served by a local static server inside the same command. The scripts were in
  `test/scratch/`, which is not delivered.
  - **Keyboard, 800x450.** Play, then walk onto the keys (Resonance rises). Walk to the centre
    valve and press E: "Fifth drone (G): open". Toggle the latch with G and strafe across keys:
    "A new chord: C pentatonic cloud", Chords 2. Walk back to the blower lever, turn and press E:
    the end screen shows "The bellows rest" with six result lines and Play again. No page errors. The valve, latch and chord steps ran on the build just before the last label, prompt-wording and hub-material tweaks. The walk-to-lever-to-end-screen run was repeated on the final export.
  - **Touch, 390x844 and 844x390 (mobile emulation).** Tap Play and hold the touch stick
    forward. The kit's touch buttons show Swell, Latch, Jump, Run and Pull. The prompt
    "Pull: open the fifth drone, G" is drawn inside the free area, clear of the buttons, in both
    orientations. No page errors.
  - **Software rendering ran slowly** (about 0.7 game seconds per real second, because `dt` is
    capped at 1/20). Holds were timed against the in-game clock. Frame rate on real hardware
    was not measured.
- Design probe: `node .imd/reads/skills/design-critic/scripts/taste.mjs --out test/scratch/taste`
  on the final export, at 320, 390 and 1440 wide. **14 of 16 checks pass:** render, layout,
  targets, contrast, eyebrows, type-sizes, type-faces, glyphs, slogans, repetition, copy-budget,
  chrome, motion and share. The 390 screenshot shows the title, briefing, options and Play
  button on the first screen. The two failures come from the platform: **casing** (the kit's
  `text-transform: uppercase`, `src/platform/shell.css:22,24,28,42,43`) and **tracking** (its
  letter-spacing of 0.08 to 0.14em). That file is protected and is replaced at publish, so the
  game cannot change either.

### Better Interface review

The six domains were applied to what the game controls: the words and options it gives the kit,
the HUD canvas overlay and the 3D scene's readability. The kit's DOM screens are platform-owned.

| Domain | Status | Evidence and notes |
| --- | --- | --- |
| Accessibility | Checked (partly) | All input goes through the kit, which covers keyboard, touch and controller. Probe targets pass at 390. Reduced motion turns off head bob and landing dip and softens the chord flash (`index.ts`). Chords and discoveries are announced in words through `hud.say`, not only by colour or light. Not performed: a screen-reader session, native 200% zoom, a physical device. |
| Layout | Checked | The overlay is placed only from `kit.hud.layout()` through `hudRoom`/`keepClear`. Screenshots taken at 390x844, 844x390, 800x450 and 1280x720. The probe found no overflow or overlap. |
| Writing | Checked | Sentence case in game text. Verb-first prompts ("draw", "open", "close", "rest the bellows"). The objective always names the next thing to try. |
| Typography | Checked | One overlay face and size (`overlay.ts:77`). The kit's scale is within the probe's bar. |
| Colors | Checked (partly) | Probe contrast passes for measured text. Text over the WebGL canvas (24 boxes) was not measured. The prompt sits on a 78% opaque dark pill to keep it legible. |
| UI | Checked | Pill radii follow the component height. Bloom and emissive levels were tuned after a washed-out screenshot. No endless DOM animation. |

Findings and fixes (each one rechecked in a new browser run or probe run):

1. **HIGH**, `src/game/index.ts:532`: the option label "Chromatic: as it was built" (and later the single word "Chromatic") was cut off at 320 wide (probe `layout`). Renamed the choices to "Five notes" / "All twelve" and "Open" / "Five minutes". The probe's layout check now passes.
2. **HIGH**, `src/game/organ.ts:356` and `src/game/index.ts:338`: with several keys sounding, key emissive light plus bloom washed the whole frame white (screenshot at 640x360). Lowered key emissive to 0.22 (white) and 0.75 (black), lowered the pipe light, and changed bloom to 0.45 / 0.5 / 0.95. The frame stays readable.
3. **MEDIUM**, `src/game/index.ts:407`: the first frame of a run took the pointer's whole trip to the Play button as look input, so the view started pointing at the vault. Look is now ignored for the first 0.2 seconds of a run.
4. **MEDIUM**, `src/game/overlay.ts:47-54`: the melody ribbon was a large grey block in the middle of short views. It now shows only when the free room is over 300px tall, is at most 320 by 40px, and uses a 35% fill.
5. **MEDIUM**, `src/game/organ.ts:320`: the blower lever, the only way to end an open recital, was hard to target (reach 3.4m). Reach is now 4.6m at grip height, and the end screen was reached in the keyboard test.
6. **LOW**, `src/game/notes.ts:117`: the prompt lowercased "(G)". Valves now have a sentence form ("fifth drone, G").
7. **LOW**, `src/game/organ.ts:154`: the brass valve hub flared under bloom when the player was close. It is now iron.

Status: **complete for stage 1**, with these limits. Frame rate was not measured on real GPU
hardware. Audio output was not listened to, because the headless browser has no audio device.
The graph is built only from the kit's context into `kit.audio.out`, and no errors were raised.
The platform-owned casing and tracking failures remain.
