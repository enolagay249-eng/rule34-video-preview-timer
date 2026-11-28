# rule34-video-preview-timer

Firefox extension that shows the video duration on rule34.xxx video thumbnails.

## How it works

- Picks thumbnails tagged `video` (from the image's `alt`/`title`).
- Builds the video URL from the thumbnail URL: `thumbnails/DIR/thumbnail_HASH.jpg` → `https://ws-cdn-video.rule34.xxx//images/DIR/HASH.mp4`.
- Loads it in a hidden `<video preload="metadata">`, so the browser downloads only the file header, not the whole video.
- Checks only thumbnails that scroll into view, two at a time.
- Saves durations in `localStorage`, so each video is checked once.

The code runs inside the page so the video server treats the request as the site's own.

## Install

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and choose `manifest.json`.

Temporary add-ons are removed when Firefox restarts.
