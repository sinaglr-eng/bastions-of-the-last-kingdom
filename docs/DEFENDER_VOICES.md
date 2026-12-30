# Defender voices

## Local verification for 0.9.6.13

The [combat sound bank](COMBAT_PRESENTATION.md#recorded-sounds) leaves all 272 lines and their triggers unchanged. Keep, Downgrade, Merge and Craft announce the resulting active defender once. Previewing a draft card or a recipe stays silent. The sound system draws A or B independently with equal probability, so the same line can repeat. A pending first catalogue load waits for the current selection. If a clip cannot be fetched or decoded, the other recording for that character is tried once. A later selection or mute cancels stale playback.

Run `node --test tests/audio*.test.mjs` to verify the MP3 hashes, rank assignments, crafting events, random selection and combat cues. The [live roster test](../tests/audio-live-roster.test.mjs) exercises 86 profiles per faction. To refresh weapon bindings from the packed assets, run `node tools/build-current-combat-audio.mjs --bindings-only`. The command checks that recording metadata stays unchanged.

## Recording history

The current game has **136 character families and 272 selection recordings**, two lines per character. This completes the 90 previously unvoiced native Dwarf and Elf characters and corrects five Human gender assignments: **190 new recordings**, alongside 82 retained recordings. All 92 original approved recordings and their exact source receipts remain preserved.

New recordings use ElevenLabs v4 (`eleven_v4`). Native Dwarf scripts include `[strong scottish accent]`; native Elf scripts include `[strong british accent]`. Every new line also has performance tags. Explicit male/female character annotations match their casting; unspecified and nonbiological identities retain their original character metadata separately from the actor choice.

Each faction has 46 distinct voice IDs. Basic ranks I–VI share their character's pair; separate champion identities have separate casting. Lady Claire retains one shared identity and approved pair across factions.

Committing a defender plays one of its two lines through the existing selection-audio system. The recordings obey mute and volume controls, duck music, cancel stale selections and retain their normal playback speed at every game speed. A native faction character never borrows an unrelated Human fallback.

The active [runtime catalogue](../public/assets/audio/voice-completion-current/catalogue.json) and [casting manifest](../public/assets/audio/voice-completion-current/manifest.json) contain the exact assignments and scripts. [Current voice constants](../game/audio/current-voice-assets.js) define the cache revision and 272-clip review contract. The older October constants describe preserved original evidence separately.

Automated checks cover all 272 real MP3s, unique casting, script tags, source preservation and browser playback through actual Keep actions. The owner confirmed all 272 lines on 2026-12-26. The [approval record](audio/approved-combat-sounds-20261226.json) identifies the voice revision and SHA-256 of the UTF-8 JSON string of sorted [unitId, clipId, MP3 SHA-256] rows. Accent strength and naturalness are not certified by those automated checks; Rune Master's Richard voice is explicitly recorded as a British-base voice directed with Scottish tags.

The single design gallery remains local only. Each character profile contains two user-initiated audio players, casting metadata and recorded script directions.

The [local Audio panel](../sites/defender-faction-atlas-20261021/README.md#audio-review--local-game-09613) shares isolated attack previews, A/B playback and per-clip comments with the existing iPad viewer. For follow-up work read `Antigravity_3Dmodels_V01/gallery/audio-comments.json` on this PC. Saving a note does not change model approvals.
