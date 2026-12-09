# Motion Studio V2

A no-build browser app for planning motion graphics, generating a detailed AI prompt, editing a declarative animation project, previewing it, and exporting a WebM.

## Open the app

Open `index.html` in current Chrome or Edge. There are no package installs or build steps. Some browsers restrict media recording and clipboard features on local files; in that case, serve this folder from a local static web server and use its localhost URL.

## V2 editing workflow

1. Describe the video and choose the art direction, frame, duration, and audience.
2. Select **Build a production-ready prompt** and copy it to your AI coding assistant.
3. Ask the assistant to return only the Motion Studio V2 JSON project.
4. Import its JSON file or paste it into the JSON panel and select **Apply JSON**.
5. Edit text, colors, scene timing, transitions, positions, and motion in the editor. Drag a visual directly on the preview to reposition it.
6. Add, duplicate, reorder, hide, or remove scene layers. Use **Undo** and **Redo** or Ctrl+Z/Ctrl+Shift+Z.
7. Export the project JSON as a backup or render a WebM video in the browser.

## Animation project

Projects use version 2 JSON with a title, canvas dimensions, duration, frame rate, and ordered scenes. Scenes contain editable text, rectangle, and circle layers, entrances, looping motion, background colors, and cut/fade/wipe transitions. The app validates imported data and renders JSON only: it never runs AI-generated JavaScript or JSX.

Projects autosave in browser local storage on the current browser origin. Export the JSON project to keep a portable copy or move it to another browser.
