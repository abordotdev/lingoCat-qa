# Fitting the cat's clothes

Every accessory the cat wears is one SVG drawn on the cat's own `0 0 230 230` grid in
[src/petAccessories.tsx](../src/petAccessories.tsx). This file is about the second half of the job:
getting the piece to actually sit on the cat.

## The rule

**A new piece is never placed by hand-editing path numbers. It is fitted on a design canvas, by the
owner, and the numbers come back as a `FIT` entry.**

That is the whole of it. The drawing is written once at its natural size and position, and `FIT` is
the single place that moves it afterwards. A hat that reads as too small is a number in a table, not
a rewritten path.

## Where the fitting happens

The fitting room is a single page: the cat, one piece at a time, and the five sliders. It is opened
**on the tablet**, not on a desktop — a piece fitted in a desktop browser has been wrong every time.
The tool itself is not part of this public copy.

Two things about it are deliberate. The drawings are not copied into the page by hand; they are
lifted out of the running app with its own `FIT` wrapper stripped off, so the fitting room cannot
drift from what the game shows. And nothing travels back on its own: the values are measured in the tablet's browser, and the
finished table is copied out of the box at the bottom and into the data file by hand.

Rebuild the page after drawing or redrawing a piece — the drawings are baked in at build time.

The fitting room is outside the Vite build, so none of it ships. The child sees finished clothes, not
sliders.

## Why it works this way

The first set of accessories was positioned by nudging finished shapes until they looked right, and
the result drifted: a scarf hung in front of the chest like a brick, a party hat floated over the
head in three pieces, and fixing one broke another because nothing recorded which number was
responsible for what. Redrawing them against measured anchors fixed the shapes, but not the last
step - whether a crown is a touch too wide, or a cap sits 18 px too high, is a judgement about how
the finished thing looks on a real picture. That judgement is the owner's, and it takes seconds with
a slider and an afternoon by trial and error in a text editor.

## The workflow

1. **Draw the piece** against the anchors in the header of `petAccessories.tsx` (ear tips, dome,
   eyes, nose, chin, neck). Natural size, natural position, no wrapping transforms.
2. **Put it on a canvas artboard** together with the cat picture and five sliders: size, width,
   left-right, up-down, tilt. Every piece keeps its own numbers, so switching between them loses
   nothing, and the artboard prints a ready `FIT` block at the bottom.
3. **The owner fits it** on the tablet and copies the block out.
4. **Paste it into `FIT`.** Pieces that are drawn go straight into the table; measurements for pieces
   that do not exist yet wait in the comment directly above it, so a fitting session is never wasted
   on work that comes later.

## The transform

One layer, applied by `Piece`, turning and scaling about `HEAD` - the middle of the head at
(107, 60), between the dome at y 26 and the eyes at y 78:

```
translate(x y) rotate(rot 107 60) translate(107 60) scale(k*w k) translate(-107 -60)
```

- `k` scales both ways, `w` widens or narrows on top of it (a jumper needs a waist, a hat does not)
- `x` / `y` nudge in the cat's own pixels; **y grows downwards**, so a positive `y` sits lower
- `rot` tilts in degrees

Scaling about the head rather than the drawing's own origin is what keeps a growing hat on the head
instead of sliding it off - which is why the earlier attempts at a size control were unusable.

An accessory with no `FIT` entry, or one whose numbers are all no-ops, gets no wrapper at all.

## What the fitting room is not

It is a working tool. **It never ships inside the app.** The child opens the wardrobe and sees
clothes that already fit; there are no sliders anywhere in the game, and nothing in the child's
profile stores a fit. `FIT` is committed source, the same for everyone.

Two things cannot be fitted this way, because they are not SVGs: the wings (an emoji pair placed in
CSS) and the fur sprays (a CSS filter on an invisible marker).
