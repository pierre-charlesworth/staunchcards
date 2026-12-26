# 3D pet redesign (preview)

Not part of the app. All 30 creature forms as 3D models baked to pixel-art sprite sheets, shown next to the current
2D sprites. Baked sheets were chosen over live 3D; the live comparison is in git history.

    npm install            # in the repo root, then again in this folder
    npm run build          # bakes sheets/ and writes dist/preview.html (needs Chromium and Pillow)

`models.js` holds the models and animations, `render.js` the low-resolution renderer and outlines, `main.js` the page.
