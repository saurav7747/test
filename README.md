# Motion Studio V1

A no-build, browser-based prototype for turning a video brief into an AI prompt, then previewing and exporting the AI's animation spec.

## Run it

Open `index.html` in a current desktop browser such as Chrome or Edge. There are no package installs or build step. If your browser restricts clipboard or recording features for local files, serve this folder with any local static web server and open its localhost URL.

## Workflow

1. Describe the video and choose its style, format, duration, and audience.
2. Select **Build my AI prompt**, then copy the generated prompt into an AI coding assistant.
3. Ask the assistant to return only the requested JSON animation spec.
4. Paste that JSON into the preview editor and select **Load preview**.
5. Preview, scrub, and select **Render video** to download a WebM recording.

## Animation spec

The app renders JSON data only; it does not execute returned JavaScript or JSX. A spec contains `title`, `width`, `height`, `duration`, `fps`, and `scenes`. Each scene has `start`, `duration`, `background`, and `layers`. Layers support `text`, `rect`, and `circle` types, with `fade`, `rise`, `slide-left`, `scale`, `grow`, and `none` entrance animations.

Canvas recording and WebM export require a browser with `MediaRecorder` and `HTMLCanvasElement.captureStream` support (for example, current Chrome or Edge).
