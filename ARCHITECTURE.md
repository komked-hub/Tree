# Architecture

TREE OF HOPE runs as a static browser app. The scroll area keeps one scene in view and renders at most 10 house buttons. Each of the two villages has 39 occupied floors and a grassy ground level. Each house record retains a stable number, village, floor and sprite frame. Search uses Unicode normalization and waits for Korean IME composition to finish.

The PXL source defines a house sprite for each of the 780 records at 64 × 64 pixels. Each village's six PNG atlases pack 65 images in a 13-column by 5-row grid. The frame order follows house numbers, from 001 in the forest and 391 in the prayer village. Twilight skies, tree branches, terrain and rooms are independent rasters. The actual house buttons are regular HTML elements, so they also support keyboard activation.
