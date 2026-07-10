# II.I vocabulary

**II.I** is the public app: person + process.  
Canonical: [`lib/copy/morpho.ts`](../lib/copy/morpho.ts) · ratios: [`lib/copy/ii-i-ratios.ts`](../lib/copy/ii-i-ratios.ts).

## Color rule

**Only color:** images, files, and profile photos.  
UI chrome (wires, tabs, text, spines) stays monochrome.

## Locked ratios

Every process locks to one frame from the first big media:

| Ratio | CSS | Use |
|-------|-----|-----|
| **Portrait** | 4 / 5 | Default tall social |
| **Landscape** | 16 / 9 | Wide social |

Later updates to that process keep the same ratio — multiviews of one story.

## Feed

1. Person-first public page — II.I brand mark, avatar, Morphline  
2. Process cards in locked ratio frames (4:5 or 16:9)  
3. **Swipe images** through the process — no link wires, no visible slider chrome  
4. **Swipe / tap Process ↔ Behind** — work vs behind-the-scenes  
5. **Trace timeline** — vertical spine so people can follow the story  

Preview: `/demo/profile`  
Phone Timorph picks Portrait/Landscape + Process/Behind when posting.
