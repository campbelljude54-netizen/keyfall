# Keyfall

A free web app that turns a video or sound into a piano lesson. No build step, no server: put this folder on any static host (GitHub Pages works) and open it over https.

- `js/app.js` screens and lesson flow, `js/stage.js` falling notes, mist and keyboard, `js/hands.js` the drawn hands, `js/pose.js` where each finger is at any moment, `DESIGN.md` how it should look
- `js/media.js` gets the sound out of a video
- `js/transcribe.js` + `js/worker.js` sound to notes on the device, `js/listen.js` hears the player's piano
- `js/match.js` names the piece from the notes that were heard and lines its printed notes up with the recording, `scores/library.bin` the 887 pieces it knows, `js/midi.js` MIDI files
- `js/arrange.js` hands, fingers, parts and lesson steps, `js/songs.js` starter songs, `js/store.js` saved songs

Run it: `python3 -m http.server` here, then open http://localhost:8000

Checks (need Node and ffmpeg): `node tests/match.test.mjs`, `node tests/arrange.test.mjs`, `node tests/fingers.test.mjs`, `node tests/pose.test.mjs`, `node tests/listen.test.mjs`, `node tests/transcribe.test.mjs song.wav notes.json`

Rebuild the song library: see `tools/scores/README.md`.

Rebuild the note finder: `tools/export_transkun.py`, then `tools/halve.py` on each file.

Credits: Transkun 2.0 (MIT), ONNX Runtime Web (MIT), Salamander Grand Piano by Alexander Holm (CC BY 3.0, shortened), Source Serif 4 and Shantell Sans fonts (OFL), Lucide icons (ISC), Mediabunny (MPL 2.0), fingering rules from Parncutt et al. 1997.


Sheet music in `scores/library.bin`: Mutopia Project (each piece CC0, CC BY 4.0 or CC BY-SA 4.0, with its typesetter), first editions of The Fryderyk Chopin Institute (CC BY 4.0) and the MuseTrainer public domain library. Every piece carries its own credit and source link inside the file, and the app shows them on the song page. They were changed: only the notes, their timing, hand and loudness are kept. Pieces under CC BY-SA stay under CC BY-SA.
