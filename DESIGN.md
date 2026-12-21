# Walk-in Organ: design

This file describes what the final source in `src/game` actually does. The game runs on the
platform kit (`src/platform`, read-only). The kit draws the title, pause, settings, controls and
end screens and the HUD text, styled by `src/platform/shell.css` and coloured by the theme the
game passes in. Everything else on screen comes from the game: the 3D scene, and an overlay
drawn on `kit.hud.canvas`.

## Colour tokens

### Kit theme (`src/game/index.ts:723`)

| Token | Value | Role |
| --- | --- | --- |
| `accent` | `#e8c77a` | Gilded gold. Selected options, the Play button, the objective rule and meter fills. |
| `ink` | `#f3ead8` | Warm parchment. All text on the kit's screens and HUD. |
| `surface` | `#120d14` | Near-black plum. Panels and screen backgrounds. |

### Game overlay (`src/game/overlay.ts`)

| Use | Value |
| --- | --- |
| Prompt pill fill | `rgba(14, 10, 16, 0.78)` |
| Prompt text | `#f5ecda` |
| Prompt outline (2px) | The target's own colour: the stop, the valve, or `#d24b4b` for the blower lever |
| Melody ribbon fill | `rgba(14, 10, 16, 0.35)` |
| Ribbon stave lines (3, 1px) | `rgba(245, 236, 218, 0.12)` |
| Ribbon notes | `hsla(hue, 75%, 66%, fade)`. The hue comes from the note's pitch class (`noteHue`, `src/game/notes.ts`), so every note keeps one colour across keys, pipes and ribbon. |

### Stop colours (`src/game/notes.ts`, `STOPS`)

Each stop's colour is used for the ring on its knob face, the glow of its rank's pipe mouths and
the outline of its prompt. Principal `#e8c77a`, Flute `#9fd8c8`, Bourdon `#8fa3e6`, Trumpet
`#f08a5d`, Mixture `#f3e9ff`, Vox Celeste `#d79ad8`, Tremulant `#c9e07a`, Zimbelstern `#ffd36b`.
The valves use `#8fa3e6`, `#e8c77a` and `#d79ad8`. The toe pistons use Soft `#9fd8c8`, Choir
`#d79ad8`, Deep `#8fa3e6`, Bright `#ffd36b`, Reed `#f08a5d` and Full `#e8c77a`. The barrel's
prompt outline and plaque are `#ff8a70`. Its lamp is red `rgb(1, 0.2, 0.15)` while recording and
gold `rgb(1, 0.8, 0.4)` while playing.

### Scene

- Background `#0d0b10` with exponential fog `#161219` (density 0.011, or 0.014 on low quality).
- Hemisphere fill `#8c95b8` over `#3b2a1c`.
- Warm sun `#ffe2b0` through the left-hand windows.
- Pipe light, which grows with loudness and swell, runs from `#8f9cff` when the sounding notes grind to `#ffd9a0` when they agree (`index.ts`, `animate`).
- Nave light `#ffb36b`.
- ACES tone mapping at exposure 1.0. Bloom strength 0.45, radius 0.5, threshold 0.95 (off on low quality).

## Typography

- **Kit screens and HUD:** `ui-sans-serif` from `shell.css`, weights 500, 700 and 800. The game
  only supplies the words: the title, tagline, briefing, option labels, action names, objective,
  meters, counters and notices.
- **Overlay prompt:** `600 15px system-ui, -apple-system, Segoe UI, sans-serif`, centred, in
  sentence case ("E: draw Trumpet 8'").
- **In-world lettering** (knob faces, plaques), drawn on canvases: Georgia or Times serif,
  600 at 34 to 42px for names and 500 at 36px for the foot marking (`src/game/textures.ts:246-265`).
  The serif belongs to the engraved-porcelain look of real drawknobs. No font files are loaded.

The kit renders sizes from 12 to 15px plus one display size for the title (40px at 390 wide,
92px at 1440). The probe counted 2 repeated sizes and 4 one-offs per width.

## Spacing and shape (overlay)

- Everything stays inside `hudRoom(layout).clear` (`src/game/hudroom.ts`): the kit's `free`
  rectangle inset by 8 to 20px. It is clipped by `keepClear`, so nothing lands on the kit's
  pieces or under the safe-area insets.
- **Prompt:** a full pill 34px tall with 16px of padding on each side, at most the room's width
  minus 8px. It sits 12px above the ribbon, or on the room's bottom edge when there is no ribbon.
- **Ribbon:** shown only while it has music on it. It fades in with the first note and fades out
  over 2 seconds once the last note is 6 seconds old, so no empty box sits on screen before
  anything is played. Three faint stave lines run across it.
  At most 320px wide, 40px tall (34px on an upright phone), with a 10px radius. Notes
  are 6px bars with a 3px radius, covering the last 8 seconds and MIDI notes 44 to 82.

## Components

| Component | Source | Behaviour |
| --- | --- | --- |
| Pedalboard | `organ.ts`, `notes.ts` | 25 keys (C3 to C5) as walkable floor. White keys are 3m wide with tops at 0.4m. Black keys are raised to 1.0m. A key sinks 0.22m under the player and glows in its note's hue. |
| Facade | `organ.ts` | 25 speaking pipes, one per key, tallest in the middle, plus 34 back pipes. Mouth glows follow each note, the swell and chord flashes. |
| Stop jambs | `organ.ts` | Two pillars with 4 drawknobs each. A drawn knob slides out 0.55m and its face lights up. The knob in reach brightens. |
| Ranks | `organ.ts` | 6 wall ranks, each a different pipe shape, that glow in the stop's colour while it is drawn. Each has a name plaque. |
| Valves | `organ.ts` | 3 iron wheels with gauges under the facade. Opening one turns the wheel, swings the needle and lights a 42m wooden drone pipe. |
| Zimbelstern | `organ.ts` | A gilded star high on the facade that spins and rings while drawn. |
| Toe pistons | `console.ts`, `notes.ts` (`PISTONS`) | Six brass studs (0.62m) set in the floor at z 7.7, three each side of the pillars, each with a glowing ring in its colour and a floor plaque. Stepping on one sinks it 0.07m, lights it and sets its registration. |
| Pinned barrel | `console.ts`, `barrel.ts` | A 3.2m oak drum beside the left pillar with a crank and a lamp. Empty: lamp dark. Listening: lamp pulses red. Recording: the drum creeps round and new pins appear. Playing: the lamp burns gold, the drum turns once per phrase and each pin lights as its note sounds. |
| Swell shutters | `organ.ts` | Nine oak louvres in a frame high above the facade. They open as Swell is held, with a warm glow behind them that follows loudness. |
| Blower lever and reservoir | `organ.ts` | The lever ends the recital. The leather reservoir rises and falls with the wind. |
| Prompt and ribbon | `overlay.ts` | Described above. |
| Music bed | `bed.ts` | A slow pad of open chords (root, fifth, octave, ninth) of sine and triangle tones through a breathing low-pass into the reverb. A new chord every 9 to 14 s, built on the last note the player sounded (or wandering C, G, D, A, F when nothing has been played for 14 s). Soft glass notes over it every 5 to 11 s. It fades in over the title screen, steps back by up to 55% when the organ is loud, and thins as the wind runs out in a five-minute recital. |
| Effects | `sound.ts` (`effect`) | Every event has a sound: key (pipe speech with a chiff), a newly found key (a faint high chime), footsteps on stone and on keys, jump (a rush of air), landing, stop drawn and pushed in, valve, toe piston, latch, barrel listening / pinned / stopped, new chord (bells), the next step of the objective (a rising three-note chime with a lift of the pipe light), the blower starting at the start of a run, and the blower winding down at the end. |
| Kit HUD | `index.ts` | Objective (the next thing to try, in order: keys, stops, a valve, a toe piston, a chord with the latch, the barrel, then free play). Meters: Harmony (how sweet the sounding notes are together), Swell, plus Latch while the latch holds notes. Counters: Recital or Wind left, Chords, Resonance, and Barrel ("Listening", "Rec 0:07", "Turn 3") only while the barrel is in use. Notices for each discovery. |

## Responsive behaviour

- The 3D view fills every viewport. The camera aspect is kept by the kit, and render targets are
  sized from `renderer.getDrawingBufferSize()`.
- The overlay reads `kit.hud.layout()` every frame. In the **wide** and **upright** layouts it
  shows the prompt and the ribbon. When the room is under 300px tall, or in a **short** (phone on
  its side) view with under 150px free, the ribbon is dropped and only the prompt remains.
- On touch, the kit shows a stick and five buttons named by the game: Swell, Latch, Jump, Run and
  Pull. The prompt uses the button's name ("Pull: open the fifth drone, G"). On a controller it
  says "X", and on a keyboard "E".
- Title option labels are short words that can wrap ("Five notes", "All twelve", "Open",
  "Five minutes"), so nothing is cut off at 320 wide.
- Quality settings: the sun's shadow map is redrawn every second frame on high and every third on
  medium, since only the keys move. Low turns off shadows, bloom and sunbeams and uses fewer motes. High uses
  2048 shadow maps and MSAA. Reduced motion turns off head bob and landing dip and softens the
  chord flash.
