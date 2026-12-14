# SnapEdge Universal Logo Kit

This folder is the **single source of truth** for the SnapEdge brand logo.
Every icon, favicon and preview image in this repository is generated from —
and must stay identical to — the canonical assets here.

## Canonical Logo

**SNAP//EDGE wordmark** — blocky pixel-style letters in glowing cyan
on a dark navy background.

- Canonical raster: [`snapedge-logo.png`](./snapedge-logo.png) (original upload, 278×48)
- Canonical vector: [`snapedge-logo.svg`](./snapedge-logo.svg) (pixel-traced from the raster, infinitely scalable)

## Brand Colors

| Token          | Hex       | Usage                                  |
| -------------- | --------- | -------------------------------------- |
| Logo cyan      | `#00F0F0` | Wordmark glyphs, glow                  |
| Logo navy      | `#11141D` | Logo background, icon background       |
| Accent magenta | `#FF2D95` | UI accents (matches app theme)         |
| Accent green   | `#00FFAA` | UI accents (matches app theme)         |
| App background | `#05080D` | Page / theme background (`theme_color`) |

## Asset Inventory

| File                   | Size        | Surface                                                        |
| ---------------------- | ----------- | -------------------------------------------------------------- |
| `snapedge-logo.png`    | 278×48      | Original uploaded wordmark — source of truth                    |
| `snapedge-logo.svg`    | 222×18 vb   | Canonical vector wordmark, transparent background, glow filter  |
| `snapedge-logo-bg.svg` | —           | Same wordmark on the navy background                            |
| `snapedge-logo-1024.png` | 1024×83   | Hi-res transparent wordmark (presentations, docs, videos)        |
| `favicon.svg`          | 18×18 vb    | Browser tab icon (modern SVG favicon) — S glyph of the wordmark  |
| `favicon.ico`          | 16/32/48    | Browser tab + URL bar (classic, all browsers)                    |
| `favicon-16x16.png`    | 16×16       | Browser tab fallback                                              |
| `favicon-32x32.png`    | 32×32       | Browser tab fallback                                              |
| `apple-touch-icon.png` | 180×180     | iOS home screen / bookmark                                        |
| `icon-192.png`         | 192×192     | Android / PWA install prompt                                      |
| `icon-512.png`         | 512×512     | PWA install, maskable, splash screens                             |
| `og-image.png`         | 1200×630    | URL / social share previews (OpenGraph, Twitter, Slack, Discord)  |

The full wordmark does not fit legibly into a 16px favicon, so the smallest
surfaces use the **S glyph extracted directly from the canonical wordmark**
(same pixel grid, same cyan, same navy). Everything 180px and up always uses
the complete **SNAP//EDGE** wordmark.

## Where the Logo Is Wired In

- **Chrome tab / URL bar** — `public/brand/favicon.ico`, `favicon.svg`
  (declared in `app/layout.tsx` → `metadata.icons`)
- **Apple touch icon** — `public/brand/apple-touch-icon.png`
- **PWA manifest icons** — `public/manifest.webmanifest`
- **URL / social share preview** — `public/brand/og-image.png`
  (`metadata.openGraph` + `metadata.twitter` in `app/layout.tsx`)
- **App header & footer** — the text logo `SNAP//EDGE` rendered in
  `components/snapedge-app.tsx`

## Rules for Coding Agents

1. **Never re-create or restyle the logo.** Always copy files from
   `public/brand/` or reference them by URL (e.g. `/brand/icon-512.png`).
2. The canonical logo is the **SNAP//EDGE wordmark** in `#00F0F0` cyan with a
   soft cyan glow, on `#11141D` navy. Any new surface (email, invoice, banner,
   splash screen, docs) must use these exact assets or colors.
3. The S-glyph monogram (`favicon.svg`) is the only approved compact variant
   for surfaces smaller than ~64px.
4. If a new size is ever needed, scale `snapedge-logo.svg` / `favicon.svg` —
   they are pixel-true vector traces of the original wordmark, so any size
   stays faithful.
5. Keep the aspect ratio intact (wordmark ≈ 12.3 : 1). Never stretch, recolor
   or add effects beyond the existing glow.
