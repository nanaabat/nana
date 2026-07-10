# II.I vocabulary

**II.I** is the public app: person + process.  
Canonical: [`lib/copy/morpho.ts`](../lib/copy/morpho.ts) · ratios: [`lib/copy/ii-i-ratios.ts`](../lib/copy/ii-i-ratios.ts).

## Color rule

**Only color:** images, files, and profile photos.  
UI chrome (wires, tabs, text, spines) stays monochrome.

## Locked ratios (Instagram sizes)

Every process locks to one hero frame from the first big media.
Process strip thumbs are **minis of that same ratio** (not forced square).

| Frame | Ratio | Pixels | Use |
|-------|-------|--------|-----|
| **Portrait** | 4:5 | 1080 × 1350 | Tall IG feed |
| **Landscape** | 1.91:1 | 1080 × 566 | Wide IG feed — default first style |
| **Story** | 9:16 | 1080 × 1920 | Stories / Reels |

Default for a new process with no ratio yet: **landscape**.

## Feed

1. Person-first public page — II.I brand mark, avatar, Morphline  
2. Process cards: big locked-ratio hero → **PROCESS** strip  
3. Vertical dots track the active view; tap **Process** label to flip to **Behind**  
4. Horizontal thumbs = mini of the chosen post size, linked by a thin mono line  
5. Social row (like / comment / save)  

Preview: `/demo/profile`  
Phone Timorph picks 4:5 / 1.91:1 / 9:16 + Process/Behind when posting.
