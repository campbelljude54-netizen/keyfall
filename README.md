# Keyfall

A free web app that turns a video or sound into a piano lesson. No build step, no server: put this folder on any static host (GitHub Pages works) and open it over https.

- `js/app.js` screens and lesson flow, `js/stage.js` falling notes, mist and keyboard, `js/hands.js` the drawn hands, `js/pose.js` where each finger is at any moment, `DESIGN.md` how it should look
- `js/media.js` gets the sound out of a video
- `js/transcribe.js` + `js/worker.js` sound to notes on the device, `js/listen.js` hears the player's piano
- `js/arrange.js` hands, fingers, parts and lesson steps, `js/songs.js` starter songs, `js/store.js` saved songs

Run it: `python3 -m http.server` here, then open http://localhost:8000

Checks (need Node and ffmpeg): `node tests/arrange.test.mjs`, `node tests/fingers.test.mjs`, `node tests/pose.test.mjs`, `node tests/listen.test.mjs`, `node tests/transcribe.test.mjs song.wav notes.json`

Rebuild the note finder: `tools/export_transkun.py`, then `tools/halve.py` on each file.

Credits: Transkun 2.0 (MIT), ONNX Runtime Web (MIT), Salamander Grand Piano by Alexander Holm (CC BY 3.0, shortened), Source Serif 4 and Shantell Sans fonts (OFL), Lucide icons (ISC), Mediabunny (MPL 2.0), fingering rules from Parncutt et al. 1997.
