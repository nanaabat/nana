# II.I vocabulary

**II.I** is the public app: person + process.  
Canonical: [`lib/copy/morpho.ts`](../lib/copy/morpho.ts) · ratios: [`lib/copy/ii-i-ratios.ts`](../lib/copy/ii-i-ratios.ts).

## Color rule

**Only color:** images, files, and profile photos.  
UI chrome (wires, tabs, text, spines) stays monochrome.

## Locked ratios (Instagram feed sizes)

Every process locks to one hero frame from the first big media.
Process strip thumbs are always **1:1**.

| Frame | Ratio | Pixels | Use |
|-------|-------|--------|-----|
| **Portrait** | 4:5 | 1080 × 1350 | Tall IG feed |
| **Landscape** | 1.91:1 | 1080 × 566 | Wide IG feed — locked first style |
| **Process thumb** | 1:1 | square | Linked strip under the hero |

Default for a new process with no ratio yet: **landscape**.

## Feed

1. Person-first public page — II.I brand mark, avatar, Morphline  
2. Process cards (locked first style): big IG-ratio hero → **PROCESS** strip  
3. Vertical dots track the active view; tap **Process** label to flip to **Behind**  
4. Horizontal **1:1** thumbs linked by a thin mono line  
5. Social row (like / comment / save)  

Preview: `/demo/profile`  
Phone Timorph picks Portrait 4:5 / Landscape 1.91:1 + Process/Behind when posting.
