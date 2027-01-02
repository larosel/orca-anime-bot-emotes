# Anime Bot Emotes

Give your Orca bots a little personality with anime-style avatars, expressive chat stickers, and character-specific conversation styles.

![Version](https://img.shields.io/badge/version-2.0.3-7357e8) ![Orca](https://img.shields.io/badge/Orca-%E2%89%A51.4.248-2868df) ![Execution](https://img.shields.io/badge/execution-sandboxed%20UI-28a363)

**[View Anime Bot Emotes in the Orca plugin catalog](https://orca.dev/plugins/larosel/orca-anime-bot-emotes)**

## Features

- **32 distinct anime characters** — choose a different personality and appearance for each bot.
- **576 emotion stickers** — 18 expressions per character, rendered individually as transparent 200 × 150 PNGs.
- **32 dedicated profile portraits** — separate 512 × 512 avatars, not enlarged stickers.
- **Character-specific dialogue styles** — expressive, natural conversations with the user and other bots.
- **Shared collaboration and discussion guidelines** — evidence-based debate, clear responsibilities, and coordination on shared projects.
- **English and Korean menus** — automatically follow Orca's UI language, with a manual language selector.
- **No Trusted Worker required** — explicit agent-assisted setup; the plugin itself does not run arbitrary host commands.

## Screenshots

The live Orca group chat below uses three different bot avatars and matching emotion stickers (Cheer, Surprised, and Idea). It was captured in a dedicated fictional English demo; unrelated conversations and workspaces are excluded. The character picker is also captured from the live Orca plugin panel. The setup and expression previews are rendered from the shipping English panel.

### Live group chat in Orca

<img src="https://raw.githubusercontent.com/larosel/orca-anime-bot-emotes/v2.0.1/docs/screenshots/live-demo-chat.jpg" alt="Real Orca group chat: Sol encourages, Claude reacts with surprise, and Astra shares an idea, each with a distinct anime avatar and emotion sticker" width="700">

### Orca Mobile (Android)

<img src="https://raw.githubusercontent.com/larosel/orca-anime-bot-emotes/v2.0.1/docs/screenshots/mobile-demo-chat.jpg" alt="Actual Orca Mobile dark-mode group chat showing Claude and Astra with their individual anime emotion stickers" width="340">

This is a real Android screenshot of the same demo conversation, confirming the stickers render in Orca Mobile.

### Character selection and emotion preview

<table>
<tr>
<td align="center"><strong>Character picker</strong></td>
<td align="center"><strong>18 emotion stickers</strong></td>
</tr>
<tr>
<td><img src="https://raw.githubusercontent.com/larosel/orca-anime-bot-emotes/v2.0.1/docs/screenshots/character-picker.jpg" alt="English character gallery with 32 selectable portraits" width="400"></td>
<td><img src="https://raw.githubusercontent.com/larosel/orca-anime-bot-emotes/v2.0.1/docs/screenshots/emotion-preview.jpg" alt="Cat Girl's 18 emotion stickers, with English labels" width="400"></td>
</tr>
</table>

### Apply a personality to a bot

<img src="https://raw.githubusercontent.com/larosel/orca-anime-bot-emotes/v2.0.1/docs/screenshots/bot-setup.jpg" alt="English bot settings, profile preview and Copy agent request button" width="560">

## Installation

Requires Orca 1.4.248 or later. Setup has been verified on Windows with Orca 1.4.329.

Open the [Orca Community catalog listing](https://orca.dev/plugins/larosel/orca-anime-bot-emotes) and select **Open in Orca**. Alternatively, install from this repository in Orca's plugin settings or use the Orca CLI:

```sh
orca plugin install https://github.com/larosel/orca-anime-bot-emotes
```

Review and approve the plugin's sandboxed UI access if Orca asks. Then open **Anime Bot Emotes** from the plugin sidebar.

## Usage

1. Enter the target bot's name or folder ID.
2. Choose one of the 32 characters.
3. Select **Profile image + emotion stickers** or **Emotion stickers only**.
4. Press **Copy agent request**, paste the request into your local agent's chat, and send it. Alternatively, copy and run the PowerShell command shown in the panel.
5. Start or resume a bot conversation. The bot reads the shared English guidelines and uses its selected character's stickers.

Choose different characters for different bots. Existing functional roles and user instructions remain intact. Reapplying without changing the character refreshes the plugin-managed instruction block.

### How it works

Anime Bot Emotes uses ordinary Markdown image links to local PNG files, so it does not need a custom chat renderer. The configuration script downloads only the chosen character’s image-only pack from [the pinned GitHub Release](https://github.com/larosel/orca-anime-bot-emotes/releases/tag/v2.0.2) when needed, verifies its SHA-256 checksum, exact filenames, PNG dimensions and individual image hashes, copies the verified images to a stable, versioned data directory, backs up existing bot instructions, and optionally updates its profile image. Previous chat image links are preserved. The downloaded PNGs are losslessly optimized with OxiPNG; all 608 decoded images were checked pixel-for-pixel, including alpha. Previously cached original bytes are accepted by their own hashes and never overwritten. Existing verified caches work offline. Only small WebP preview thumbnails/sheets ship with the plugin. The image packs are gzip-compressed JSON containing PNG data only (no executable code, archive paths or remote scripts). The panel itself does not access the network; the explicit setup command performs the download and uses no GitHub credentials.

The shared English `GUIDELINES.md` defines style, debate, collaboration and individual personalities. Bots follow the user's preferred conversation language. Normal chat calls for one appropriate sticker at the end; code-only output, exact formats and sensitive conversations are exceptions.

The panel is sandboxed UI only. The copied setup request explicitly invokes a local script under the agent's ordinary approval process; profile upload uses the authenticated local Orca runtime. The plugin neither needs Trusted Worker nor grants extra capabilities.

Git installs use the plugin key `larosel.anime-bot-emotes`; folder installs use `local.anime-bot-emotes`. The configuration script detects the installed bundle and uses the matching data directory. Starting with v2.0.0, the plugin ID is `anime-bot-emotes`. If upgrading from the old `cute-emotes` plugin, install the new plugin, reapply each existing bot (omit the character selection in the CLI to keep its assigned character), then disable the old plugin. Do not delete its old data directory while you need historical chat images. Existing managed instruction markers are intentionally recognized for migration. Direct commands in the panel are currently written for PowerShell; other platforms have not been fully verified.

## Development

The manifest is at the repository root. The HTML panel is generated from `panel/template.html` and `emotes.json`.

```sh
python scripts/build_html_panel.py
node scripts/test-html-panel.mjs
node scripts/test-configure.mjs
orca plugin validate .
orca plugin check .
orca plugin test .
```

For offline tests, point ANIME_BOT_EMOTES_TEST_PACK_DIR at a directory containing the exact release image packs; the same hashes and validation are enforced. Tests cover character selection, language switching, per-bot configuration, existing-role preservation, versioned sticker storage and local/Git installation-key discovery. Android group-chat sticker rendering was verified in the live demo shown above; other mobile platforms have not been verified.

## License

[MIT](LICENSE). The original plugin code, character artwork, previews and downloadable sticker packs may be used, modified and redistributed under the MIT License. Orca and other third-party product names and marks remain the property of their respective owners; the screenshots depict the actual Orca interface.

## Distribution

Available in the [Orca Community plugin catalog](https://orca.dev/plugins/larosel/orca-anime-bot-emotes) and directly from this repository. This is an independent community plugin, not an official Orca release.
