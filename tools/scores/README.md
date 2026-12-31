How `scores/library.bin` was made. The scripts use the paths of the machine they ran on; change them at the top.

1. `pick.py` lists solo keyboard pieces in a copy of MutopiaProject/MutopiaProject.
2. `one.sh` turns each LilyPond file into MIDI (LilyPond 2.25), with no network and no privileges, because the files can hold code.
3. `chop.py` reads one edition of each work from pl-wnifc/humdrum-chopin-first-editions (music21).
4. `mt.py` reads original piano works from musetrainer/library. Arrangements by unnamed or living arrangers are left out.
5. `build.py` keeps pieces whose license allows sharing and changes, and packs them with their credits.
