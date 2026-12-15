# PedalCAD

PedalCAD is an offline desktop pedalboard designer in early development. Connect audio, DC power, MIDI and expression ports on a schematic, then place the same devices on a board and plan cable lengths.

![PedalCAD showing the Sunday Set schematic with seven devices, the device library on the left and the selected Drift pedal's connections on the right](assets/sunday-set.png)

## Try the editor

With project dependencies and the Electron runtime installed, run `npm start` from this repository. This builds the React interface and opens the Electron window. On Windows PowerShell use `npm.cmd` for npm commands.

1. Start with **Sunday Set**. Select a device to inspect its jacks. Toggle **Power wires** and **Junction wires** to expand the paired labels.
2. Choose **Project → New** for a blank project. Use **Library → New component** or the copy button beside a library entry. Set the brand, model and ports. Drag pin tips in the symbol preview or enter their offsets.
3. Click the saved library entry twice to add two copies. Click OUT on the first, then IN on the second. Drag a component, scroll to zoom, drag the background to pan or use **Fit**. Escape cancels a pending connection.
4. Click a cable to disconnect or rename it. Use the curved arrows to undo and redo. Click the empty canvas to edit the project name or toggle automatic recovery.
5. Use **Project → Save** (Ctrl+S or ⌘S) to save your current `.pedalcad` file. The first save asks for a location. **Save as…** (Ctrl+Shift+S or ⇧⌘S) switches to a new file. Use **Project → Open** to reopen a project. Component definitions travel with the project. Select a device and use **Export JSON** to share an individual definition, or choose **Library → Import** to add one.

With **Snap** on, drag a device until its connected pins line up with the facing pins on another device. The cable straightens automatically. Turn **Snap** off for fine positioning.

Use the button beside **Device library** to collapse or reopen the sidebar. Its search text is preserved.

Open **Settings** to switch between English, Japanese and Simplified Chinese. The default theme follows the OS. Choose Studio dark or Paper light for a manual override.

## Draw a loop with labels

Use labels to draw a loop switcher and its effects in separate areas of the schematic. For example, label the switcher's SEND and the first effect's IN with `L1_SEND`. Use `L1_RTN` for the last effect's OUT and the switcher's RETURN.

- **For an existing connection**, click the wire or either label. In the inspector, select **Label** or **Wire** and edit **Net name**. Both ends highlight together. **Auto** follows the **Power wires** and **Junction wires** switches and shows other connections as wires.
- **To connect by name**, press **L** or click **Label**, then click a free pin and enter a name. A dashed label is waiting for a partner. Click a compatible pin, choose the waiting name or type it exactly, and select **Connect**. Press **Esc** to exit label mode. You can also right-click a pin to label it directly.
- Names are case-sensitive. Each name pairs two ports of the same signal type, one input and one output. Use a splitter for branches. Click a dashed label to rename or remove it. Unpaired labels are saved with the project and do not create board cables.

## Lay out a board

Choose **Board** at the top right. Devices start beside the board. Thin white lines show the schematic connections that still need a physical route. To explore a finished layout, click the project name in **Schematic** and choose **Open wired board example**.

![Sunday Set in Board with seven devices, nine hand-routed cables and separate totals for detachable cables and a fixed lead](assets/sunday-board.png)

1. Click the background to set the board size. Drag devices inside the silver rim or enter their center coordinates in millimetres. Use **R** to rotate, **L** to lock and **F** to fit the view. Snap uses a 5 mm grid. Shift and an arrow key move by 0.1 mm.
2. In **Move** mode (**V**), select a white line and press **W**. Alternatively, press **W** first and click either connected jack. Click to add bends and click the highlighted destination jack to finish. Backspace removes the last bend and Escape cancels.
3. Drag a bend, double-click a segment to insert a bend or right-click a bend to remove it. **L** locks a selected route. Delete removes only the physical route. Disconnect devices in **Schematic**.
4. Press **M** and click two points to add a dimension. Drag the background in Move mode or use the middle mouse button to pan. Scroll to zoom.
5. Set extra slack per cable. Choose **Project → Export cable list · CSV** from either view. Save the project to preserve the board, measurements, locks and routes. Moving a schematic symbol leaves lengths unchanged. Moving a physical device marks its routed cables for review.

The editor estimates 2D jack-to-jack length plus slack (initially 20 mm). Vertical travel, bend radii and plug internals are omitted. Check clearances and jack positions against the hardware. For custom components enter jack coordinates from the enclosure's upper left. Older definitions without jack coordinates use estimated positions and their runs stay out of the purchase total.

The [wired example](src/demo.mjs) needs 1,880 mm of detachable cable. Its fixed lead uses 145 mm of the available 300 mm. Fixed leads, unrouted cables and runs needing review are excluded from the CSV **Buy (mm)** column.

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

The editor uses Electron, TypeScript, React, Vite, CSS, SVG and Zustand. The board editor supports a single flat rectangular surface and manual routing. Automatic routing, detailed connector geometry and 3D views are future work. Early test releases will target portable packages for Windows, macOS and Linux. No release binary has been published.

## License

[MIT](LICENSE)

The PedalCAD application icon was generated using OpenAI's image generation tools.

## Special Thanks

**GPT Astra 6.3**
