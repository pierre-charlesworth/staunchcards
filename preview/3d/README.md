# 3D pet test

A throwaway comparison, not part of the app: the current 2D creatures against 3D models drawn as pixel art, live
(three.js) and baked to sprite sheets. Covers Hilalarva, Qamoth, Badr Moth and Jamal.

    npm install            # in the repo root, then again in this folder
    npm run build          # bakes sheets/ and writes dist/preview.html (needs Chromium and Pillow)

`models.js` holds the models and animations, `render.js` the low-resolution renderer and outlines, `main.js` the page.
