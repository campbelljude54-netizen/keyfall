# DESIGN.md

How Keyfall looks and feels. Read this before changing any screen. Rules come from two Reels Jude chose (18 rules by arshan.adili, workflow by nick_saraev) and Jude's reference picture of a drawn hand on a drawn keyboard.

## Feel
Two places. The pages are warm paper: calm, left aligned, bold serif titles, white cards, one red-orange accent, taken from the redesigned app in the first Reel. The lesson is night: a keyboard and hands inked on a dark starry sky, taken from Jude's picture. The night shows up on the pages only inside pictures.

## Colors
Drawn in black and white first. Color comes last and always means something.

| Name | Value | For |
|---|---|---|
| Paper | #faf7f2 | page background, status bar |
| Card | #ffffff | the one card style, sheets |
| Soft | #efeae1 | round shortcuts, quiet buttons |
| Text | #211d1a | main text, icons |
| Second | #6f685f | second-line text (5.2:1 on Paper) |
| Accent | #cf3a1c | main buttons, progress, stars (4.8:1 with white) |
| Accent pressed | #a02a12 | main buttons while pressed |
| Night | #121016 | lesson background, song pictures |
| Ink / Key | #1b1a1f / #fbfaf6 | drawn lines and black keys / white keys |
| Cyan | #46eaec | right hand |
| Coral | #ff8d63 | left hand |
| Red | #ff4d57 | a wrong key |

No gradients behind text. The mist is always behind the notes.

## Type
Source Serif 4 bold for titles: Display 34/38, Heading 21/26. System sans for the rest: Body 16/22, Button 16 semibold, Caption 13/18. Shantell Sans only inside the drawn stage. Inputs are never under 16. Titles fit one line. Labels we write are one or two words; song names wrap.

## Spacing
4, 8, 12, 16, 24, 32. Screen edge 20. 28 above every section header, 12 below it. Space separates things, not lines.

## Buttons
At least 44 tall, fully round ends. Main: Accent, white label, darker bottom edge, soft shadow. Quiet: Soft, Text label. Pressed: darker, bottom edge and shadow gone, scale .97. Loading keeps its label. Icons: Lucide outline only, 24 grid, 1.9 stroke.

## App parts
- Card: white, corner 18, padding 12, shadow 0 1 2 / 0 6 20 at 6%. One style for songs, parts and settings.
- Pictures of songs: rounded squares, 56, corner 12, night with the song's own notes.
- Tab bar: Home, Songs, Settings.
- Notes: flat hand color, Ink outline, note letter at the bottom, finger number above it.
- Keys: a little uneven, like a drawing. A key to press fills with its hand's color and breathes. Right: stays filled while held. Wrong: Red for a moment.
- Hands: outlined, three joints a finger, creases, nails, flat shade on the right side, shadow on the keys, fading out at the wrist.
- Layout: keys keep a real key's shape, about five times as long as wide, never above a third of the screen. The falling notes get the rest. One key size per step, as large as the notes allow; when hands are far apart the view follows the music.
- A right key: a paper tick floats up from it.
- Thumb: shorter, thicker, set low and hooked inward, nail toward the outside. Every finger carries its number; only the ones to press are colored.
- Finger timing: exactly on the key when the note sounds, held until it ends, then travels. `tests/pose.test.mjs` checks this.
- Motion: only the lesson and the home picture move. Honor reduced motion.

## How it teaches
From the research in the project (evidence is moderate to weak, so the app never claims to be proven).
- Watch, one hand, then both. The notes wait.
- Help fades after each clean run: lights, letters and hands, then the notes. A miss or a long wait brings help back for that one note. Three slips step the help back up.
- After a miss: the few notes around it, slowly, until three clean in a row.
- Faster speeds open after a clean run. Skipping ahead is always possible.
- A part played from memory is learned, and returns on Home after 1, 3 and 7 days.
- Praise names what went well. No coins, no streaks. The app hears notes, so it never judges fingers.
- "Done for today" after 12 minutes, a hand break every 20.
- An octave is told from one key by comparing with that key heard alone on the player's piano (the tune-up).
