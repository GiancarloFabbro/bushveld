# Bushveld for Apple TV (Vircon32 ROM)

This folder builds `build/bushveld.v32`, a Vircon32 cartridge you can play in RetroArch
(the Vircon32 core is included in RetroArch for Apple TV).

**Status:** Phase 4, playable. The ROM has the full TV interface: title, setup, game, Field Guide,
camp menu, results and How to play, with saves on the memory card. The rules in `src/rules/` play games
identical to the JavaScript's, checked move by move.

**Controls:**

| Gamepad | Action |
|---|---|
| D-pad | Move the cursor |
| A | Choose / place |
| B | Back / undo the turn |
| L / R | Rotate the tile, or view other reserves |
| X | Ranger badge / release an animal / skip a chase |
| Y | Field Guide |
| Start | Camp menu |

## Build

Requirements: Node 22+, Chrome or Edge (used headless to render the art), and the
[Vircon32 dev tools and emulator](https://github.com/vircon32/ComputerSoftware/releases).

```powershell
.\rom\build-rom.ps1          # full build (renders assets, compiles, packs)
.\rom\build-rom.ps1 -SkipAssets -Run   # code-only rebuild, then open in the emulator
```

The latest build is committed as `dist/bushveld.v32`: upload that file to RetroArch on the Apple TV.

Tool locations default to `E:\Personal\Vircon32\...`; override them with `VIRCON32_TOOLS`,
`VIRCON32_EMULATOR` and `CHROME_PATH`.
In the emulator, click inside its window once: it doesn't start running until the window has focus.
Keyboard: arrows = D-pad, X = A, Z = B, S = X, A = Y, Q/W = L/R, Enter = Start.

## How it works

| Step | File | What it does |
|---|---|---|
| Render | `tools/gen-assets.mjs` → `tools/render.html` / `render.js` | Loads the web game's `js/art.js` in headless Chrome and draws its SVG art into packed sprite sheets (≤1024×1024): tile layers at three hex sizes (16/24/36 px), UI icons, the landscape, and bitmap fonts (Fraunces and Nunito). Runs `js/sound.js` against an `OfflineAudioContext` on a virtual clock to record every sound effect, animal call and a seamless 24 s ambience loop. |
| IDs | `src/gen/assets.h` (generated) | Texture, region, font and sound IDs, plus `define_asset_regions()`. |
| Convert | `png2vircon`, `wav2vircon` | PNG → `.vtex`, WAV → `.vsnd`. |
| Code | `src/main.c`, `src/ui/*.h`, `src/tiles.h`, `src/text.h` | The screens (`ui/scr_game.h` for turn flow, bots, Field Guide and camp menu; `ui/scr_menus.h` for title, setup, results and rules), the board camera and cursor (`ui/boardview.h`), and shared UI parts (`ui/app.h`). Tiles are drawn as stacked layers. |
| Pack | `packrom` with `build/rom.xml` (generated) | Produces `build/bushveld.v32`. |

The art and sounds come from the web game's own code, so changes to `js/art.js` or `js/sound.js`
carry over on the next build.

## Rules port and tests

`src/rules/` ports `js/core.js` and `js/engine.js`: scoring, Sightings, Seasons, Shared Reserve, the market, turn flow and the bots.
The same source compiles with the Vircon32 compiler and natively with MSVC (C++ mode, `BV_NATIVE`), using the `ARR()`
macro for arrays. The bots score moves in whole thousandths of a point (in `engine.js` too), so both versions make
identical decisions.

```powershell
.
om	ests
un-rules-test.ps1 -Games 200 -Full   # native C vs JS: every move, market, RNG state and card score
.
om	estsuild-test-rom.ps1 -Games 8 -Run      # the same games inside Vircon32, compared by trace hash
```

`tests/ref-trace.js` writes the JavaScript trace, and `src/rules/trace.h` writes the C one in the same format.
The test ROM also reports how long the bots take. Click the emulator window once to start it.

## Vircon32 C gotchas

- Strings are `int*`, with one character per 32-bit word. Use the `CH_*` codes for `· — ’ é × ★`.
- There is no `?:` operator.
- `color_orange` and other `color_*` names are macros in `video.h`, so don't reuse them.
- `>>` is an arithmetic shift. Mask the result to get JavaScript's `>>>`.
