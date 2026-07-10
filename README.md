# Writer Word Count

An Obsidian plugin that displays Chinese novel word counts matching online writing platform standards (e.g., 作家助手 / Author Assistant).

## Why this plugin?

Obsidian's built-in word count treats Chinese text like English: it counts CJK characters as "words" but **excludes Chinese punctuation** (quotes, commas, periods, dashes, ellipsis, etc.).

Online Chinese writing platforms like 作家助手 (Author Assistant) **include Chinese punctuation** in the word count. For a typical novel chapter with dense dialogue, the difference can be **200–400 words** per chapter.

**Example** — A real chapter:
| Counter | Words | Method |
|---|---|---|
| Obsidian built-in | 2,400 | Chinese chars + English words |
| Writer Word Count | **2,699** | Chinese chars + Chinese punctuation + English words |

The 299-word gap? All Chinese punctuation marks (quotes, dashes, ellipsis, commas, periods).

## Features

- **Status bar word count** matching writing platform standards
- **Real-time updates** as you type (with debounce)
- **Click to cycle** display modes:
  - Writer word count (default): Chinese chars + punctuation + English words
  - Chinese chars only
  - Multi-dimension: chars / punctuation / English / total chars
- **Compare mode**: optionally show Obsidian's native count alongside for reference
- **Customizable suffix**: "字", "words", or anything you like

## Installation

### From Community Plugins (recommended)

1. Open **Settings** → **Community plugins**
2. Browse and search for "Writer Word Count"
3. Click **Install**
4. Enable the plugin

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/your-repo/writer-word-count/releases/latest)
2. Create `writer-word-count` folder in your vault's `.obsidian/plugins/` directory
3. Copy the three files into that folder
4. Enable the plugin in **Settings** → **Community plugins**

## Usage

Once enabled, the status bar at the bottom shows the word count. Click it to cycle through display modes. Open **Settings** → **Plugin Options** → **Writer Word Count** to configure:

- Show Obsidian native count for comparison
- Default display mode
- Custom suffix

## How the count works

```
Writer Word Count = Chinese characters (CJK) + Chinese punctuation + English words

Chinese punctuation includes:
  - Full-width punctuation: ，。、！？：；【】（） etc.
  - Curly quotes: "" ''
  - Dashes: —
  - Ellipsis: …
  - CJK symbols and punctuation (U+3000–U+303F)
  - Full-width ASCII variants (U+FF00–U+FFEF)
```

## Requirements

- Obsidian v0.15.0 or higher

## License

MIT
