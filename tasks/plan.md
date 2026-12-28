# Implementation Plan: Refine the Pombagira trident

## Overview

Refine the trident geometry in `src/components/sections/ritual/scene.ts`: lower its visible height by another 20%, replace the uneven side-prong paths with a single lower semicircle, and keep the center prong vertical.

## Architecture Decisions

- Keep all geometry construction inside the existing `buildPombagiraTrident` function.
- Sample one symmetric lower semicircle of radius `1.33` with `x(θ) = r sin(θ)` and `y(θ) = baseY + r(1 - cos(θ))`; start the straight center tine at the lower vertex, remove the transverse bar, and use tangent-aligned spear tips at both ends.
- Apply a vertical scale of `0.8` around the group's ground-level origin; preserve the current materials, merge-by-material behavior, and scene position.

## Task List

### Phase 1: Trident geometry

- [x] Task 1: Replace the uneven side-prong paths with one sampled semicircle, keep the center prong straight, and reduce the vertical scale by 20%.

### Checkpoint: Geometry updated

- [x] The outer prongs form one symmetric lower semicircle of radius 1.33 with no crossbar.
- [x] The center prong remains vertical and meets the parabola at its vertex; the trident stays grounded at the origin.
- [x] The two merged material geometries remain intact.
- [x] `npm run lint` and `npm run build` pass.
- [ ] Inspect the rendered silhouette at desktop and mobile sizes (not performed; local browser access was denied).

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Interpolation makes the sampled semicircle appear uneven | Medium | Use evenly spaced angular samples and inspect the resulting silhouette. |
| Vertical scaling makes the buried shaft too short | Low | Scale around `y = 0`; verify the shaft still extends below the ground plane. |
| Tip orientation breaks the join with a side shaft | Medium | Orient each tip to the curve's terminal tangent and inspect the assembled silhouette. |

## Open Questions

- None. The user approved the outward direction, straight center prong, 0.30-unit offset, and additional 20% height reduction.
