# DemoStrip

The ruled strip under the hero that lists up to four seeded demo pastes. It satisfies golden path step 1.

## Data
`GET /api/demo-pastes`, first 4 items: `title`, `removedCount` ("N secrets removed", "1 secret removed" or "No secrets found"), link to `/p/[id]`. Every item carries the Demo badge.

## States
Loading: four items with two `sb-demos__skel` bars each. Empty or error: hide the whole strip; the page still works.

## Rules
- Titles truncate with an ellipsis on one line; the full title is the link's accessible name.
- Under 980px the label stacks on top and items scroll sideways with snap.
