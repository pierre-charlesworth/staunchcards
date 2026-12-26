# The creatures' art

The 30 forms are 3D models, baked to pixel-art sprite sheets in `public/pet/forms/`. Change `models.js`, then, from the
repo root:

    pip install pillow     # once
    npm run creatures      # CHROME_PATH=/path/to/chrome to use an installed browser

and commit the sheets with the change. Clips and frame counts are in `src/pet-sheets.js`.
