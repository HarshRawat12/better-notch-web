# Better Notch website: notes for editing

Open index.html in a browser (or any static host). No build step for the page itself.

## Where to change things
- All text is in index.html. Lines marked `<!-- EDIT: -->` are the ones Harsh will most likely change
  (hero spelling fixes, pricing cards, contact address).
- Pricing: the two `<article class="plan">` blocks. Switching to "free forever" is a text-only change.
- Music: songs, covers and .lrc lyrics are listed in assets/audio/playlist.js (files go in assets/audio/).
- Clipboard sample rows: `window.BN_CLIPS` at the top of assets/js/main.js.
- Feature strip words: `FEATURES` in assets/js/main.js.
- 3D ring: edit assets/js/hero3d.source.js, then rebuild:
  `npx esbuild assets/js/hero3d.source.js --bundle --minify --format=esm --outfile=assets/js/hero3d.js` (needs `npm i three`).

## Built from the app
The live notch copies NotchWindow.xaml sizes (440 wide island, 36 px tiles, 38 px media row, r14 corners), Spring.cs
(open: response 0.25 s, damping 0.82; close: 0.21 s, no bounce), Motion.Bounce (0.94 to 1.025 to 1 in 380 ms), the
fade timings (show 180 ms after a 20 ms beat, hide 90 ms), the 250 ms close grace, toast 280 x 34 for 1.8 s, drop
state 360 x 120, and the wavy progress line (44 px period, 3 px amplitude, 26.7 px/s).

## Libraries (all free)
three.js (MIT) for the ring, Inter variable font (OFL), Fluent UI System Icons (MIT) standing in for Segoe Fluent Icons.
