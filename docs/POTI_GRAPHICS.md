# Poti decorative graphics

The public site uses original code-native vectors. No map tiles, map screenshot, photo, logo or external map API is embedded or loaded by these graphics.

## Hero route

`src/components/site/poti-route.tsx` contains an approximate, manually drawn contour based on the amber route line for **Poti route 1 (B/BE)**, page 20 of the Service Agency route annex published 28 July 2026, checked 10 December 2026:

- [Official route annex](https://www.sa.gov.ge/home/file?id=№598_ბრძანების_დანართი_მარშრუტები_b,_be_28_07_2026_16_22.pdf#page=20)
- [Agency's normative acts index](https://www.sa.gov.ge/d/normativeacts?page=1)

Only the geographic route contour is referenced. It is simplified and rotated 90 degrees for the vertical composition, with one shared start/end segment. This decorative line is hidden from assistive technology and is not a navigation map, a current route guarantee or a claim of affiliation with the Agency. It does not change the school's four-route lesson offer.

Owner feedback, 11 December 2026: remove near-duplicate points and tiny zigzags from this approximate contour; reduce the road stroke from 44 to 24 SVG units, the centre marking from 5 to 3, and use butt caps/bevel joins to avoid oversized rounded blobs. The overall contour and decorative limitations stay the same.

## Background

`roadscape.tsx` draws abstract road markings at low opacity. These curves are decorative and do not represent official exam routes or named streets. They do not intercept pointer events, animate, or load external assets.

## Lighthouse

`poti-lighthouse.tsx` is a simplified outline of the tapered cylindrical tower, projecting gallery, lantern and horizontal bands of **Poti Lighthouse**. Reference: [IALA Heritage — Poti Lighthouse](https://heritage.iala.int/lighthouses/poti-lighthouse/), using the operator's photo published with the nomination by the Maritime Transport Agency of Georgia. The reference photograph is not embedded or redistributed. The owner requested red bands, supplied by the public `--landmark-red` token.

Graphics are scoped to public pages; staff/account fonts, booking behavior and business data are unchanged.
