# Hero Video Assets

Place the hero figure video files here before submission.

## File Names

| File | Format | Use |
|------|--------|-----|
| `hero.mp4` | MP4 (H.264 / AAC) | Primary source |
| `hero.webm` | WebM (VP9) | Optional fallback for Chromium |

## Recommended Spec

| Property | Value |
|----------|-------|
| Resolution | **1920 × 1080 px** (16:9, Full HD) |
| Duration | **10 – 30 seconds**, loop-able with no hard cut at end |
| Frame rate | 24 – 30 fps |
| Audio | **Muted / silent** (autoplay requires `muted`) |
| Opacity on page | 0.08 (set in `HeroFigure.tsx`) |
| Object fit | `cover` — fills the full hero viewport |

## Integration Checklist

1. Drop `hero.mp4` (and optionally `hero.webm`) into this directory.  
2. In `app/components/ui/HeroFigure.tsx`, update the `<source>` elements:
   ```tsx
   <source src="/video/hero.webm" type="video/webm" />  {/* VP9 fallback */}
   <source src="/video/hero.mp4"  type="video/mp4" />   {/* primary */}
   ```
3. Remove the dev-only placeholder label block (`process.env.NODE_ENV === 'development'`).
4. Adjust `opacity` on the `<video>` element if a brighter/darker backdrop is preferred.
