# Glow

The one atmospheric surface: three radial gradients (blue from the bottom right, cyan in the corner, navy top left) on `glow-ground`, with a grain overlay at `grain-opacity`.

## Where it's allowed
Hero stage (`radius-stage`), the leak band and the close section (`sb-glow--bleed`, full width, no radius), and the composer's window backdrop on How it works. Nowhere else: no glowing cards, buttons or text.

## Rules
- Content inside sits above the grain (`.sb-glow > *`).
- Product panels on a glow keep their own dark `panel` background so logs stay readable.
- Cyan never becomes text; it is light, not a colour for UI.
