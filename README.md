# The Chronicle of Dynera

The code behind [dynera-seven.vercel.app](https://dynera-seven.vercel.app): a campaign chronicle with a codex, session recaps, character sheets, a damage calculator, dice and small games.

Found a bug or have an idea? Open an issue. Changes go in through pull requests, and merging one into `main` updates the live site.

## Settings

Private values are never in this repo. The live site reads them from its Vercel project:

| Setting | What it holds |
|---|---|
| `PLAYER_NAMES` | Names to swap out before anything is saved or shared (see `lib/names.js`) |
| `MEMBER_IDS` | Discord accounts that don't need the passphrase |
| `SHELF_OWNER_IDS` | Discord accounts that can open the private rulebooks |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Sign-in |
| `SCRIBE_PASSPHRASE` | The shared passphrase |
| `GEMINI_API_KEY` | The built-in AI |
| `BLOB_READ_WRITE_TOKEN` | Storage |

Previews of pull requests don't get these, so sign-in and saving don't work there.

A few tools that build the data files are left out because they hold private campaign notes. The finished files are in `public/data`.

## Tests

```
npm install
node tools/account-test.mjs
node tools/skins-test.mjs
node tools/chat-test.mjs
node tools/forum-test.mjs
node tools/pc-test.mjs
node tools/dpr-test.mjs
```

Rules content and other bundled material keep their own licences. See `public/rules/sources.json`.
