# PedalCAD

PedalCAD is an offline desktop pedalboard designer in early development. Its first editor connects audio, DC power, MIDI and expression ports on a schematic. Physical placement and cable lengths come later.

![PedalCAD showing the Sunday Set schematic with seven devices, the device library on the left and the selected Drift pedal's connections on the right](assets/sunday-set.png)

## Try the editor

With project dependencies and the Electron runtime installed, run `npm start` from this repository. This builds the React interface and opens the Electron window. On Windows PowerShell use `npm.cmd` for npm commands.

1. Start with **Sunday Set**. Select a device to inspect its jacks. Toggle **Power wires** and **Junction wires** to expand the paired labels.
2. Choose **Project → New** for a blank project. Use **Library → New component** or the copy button beside a library entry. Set the brand, model and ports. Drag pin tips in the symbol preview or enter their offsets.
3. Click the saved library entry twice to add two copies. Click OUT on the first, then IN on the second. Drag a component, scroll to zoom, drag the background to pan or use **Fit**. Escape cancels a pending connection.
4. Click a cable to disconnect or rename it. Use the curved arrows to undo and redo. Click the empty canvas to edit the project name or toggle automatic recovery.
5. Use **Project → Save as…** to write a `.pedalcad` file. Open it again with **Project → Open**. Component definitions travel with the project. Select a device and use **Export JSON** to share an individual definition, or choose **Library → Import** to add one.

With **Snap** on, drag a device until its connected pins line up with the facing pins on another device. The cable straightens automatically. Turn **Snap** off for fine positioning.

Use the button beside **Device library** to collapse or reopen the sidebar. Its search text is preserved.

Open **Settings** to switch between English, Japanese and Simplified Chinese. The default theme follows the OS. Choose Studio dark or Paper light for a manual override.

## Local data and limitations

The [desktop host](desktop/main.cjs) stores personal component JSON files in the app's user data folder. It keeps the preceding project version as a sibling `.bak` when replacing a project. The renderer keeps one optional recovery copy locally. Save explicitly to keep work. The preview and Electron use separate storage.

For a standalone renderer check, run `npm run preview:offline` and open `out/PedalCAD-preview.html` locally. It uses browser storage, file selection and downloads. Native dialogs and desktop backups require Electron. The generated file is a development aid and needs no server.

## Model and tests

- [The model](src/model.mjs) validates device records, places independent copies, connects named pins and traces junction-box paths. It reads a draft JSON format with embedded definitions.
- [The demo](src/demo.mjs) provides a searchable library of fictional components and a seven-device project. Its ratings are examples only. The editor checks connection family, direction, occupancy and some explicit DC conflicts. Check the real hardware specifications independently.
- [The test suite](tests/model.test.mjs) exercises the model offline, including invalid imports and isolated junction channels.

Run local checks from the repository root. The desktop smoke test uses an isolated profile under `out/` and substitutes file paths for the native pickers.

```sh
npm test
npm run test:ui
npm run build
npm run test:desktop
```

## Desktop roadmap

The editor uses Electron, TypeScript, React, Vite, CSS, SVG and Zustand. Multi-selection, annotations, detailed connector geometry and the physical board editor are still pending. Early test releases will target portable packages for Windows, macOS and Linux. No release binary has been published.

## License

[MIT](LICENSE)

The PedalCAD application icon was generated using OpenAI's image generation tools.
