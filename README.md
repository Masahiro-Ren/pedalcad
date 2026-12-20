# PedalCAD

[![CI](https://github.com/Masahiro-Ren/pedalcad/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/Masahiro-Ren/pedalcad/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/Masahiro-Ren/pedalcad)](https://github.com/Masahiro-Ren/pedalcad/releases/latest)
[![Total release asset downloads](https://img.shields.io/github/downloads/Masahiro-Ren/pedalcad/total)](https://github.com/Masahiro-Ren/pedalcad/releases)

PedalCAD is a free, open-source desktop editor for planning guitar pedalboards. Draw your signal chain, arrange the pedals at physical scale and estimate how much cable you need. Both views share a single `.pedalcad` project and work offline after setup.

**[Download the latest release](https://github.com/Masahiro-Ren/pedalcad/releases/latest)** · Windows x64 (`.zip`) · Linux x64 (`.tar.gz`)

[Loop label](#loop-label-new-in-v021-and-later) · [Portable builds](#portable-builds) · [Run from source](#run-from-source) · [Windows security notice](#windows-security-notice) · [Route your first cable](#route-your-first-cable) · [Keyboard shortcuts](#keyboard-shortcuts)

## One project, two views

### Schematic view

**Schematic** shows what connects to what. The Sunday Set example connects three effects, a DC power supply, a MIDI controller, an expression pedal and a junction box. Matching labels such as **PS1.2** identify the two ends of a cable. Turn on **Power wires** or **Junction wires** to see the full paths.

![Sunday Set schematic in Paper light. Drift is selected, with its audio, DC, MIDI and expression connections listed in the inspector.](assets/sunday-set.png)

#### Loop label (new in v0.2.1 and later)

Draw each effects loop on its own row. Matching labels at the two pins replace long wires on the schematic while keeping the cable on the board. Labels work with audio, DC power, MIDI and expression connections.

Choose **Project → Open** and select [examples/two-loops.pedalcad](examples/two-loops.pedalcad). Click **L1_SEND** to highlight both ends. The first loop goes from SEND 1 through Lift and Ember, then back to RTN 1 via **L1_RTN**. The second loop connects Tide and Bloom. Switch to **Board** to see all six cables.

![Two Loops schematic with matching L1_SEND labels highlighted on the switcher and Lift. Each row shows a separate effects loop.](assets/two-loops.png)

- **For an existing connection**, click the wire or either label. In the inspector, select **Label** or **Wire** and edit **Net name**. Both ends highlight together. **Auto** follows the **Power wires** and **Junction wires** switches and shows other connections as wires.
- **To connect by name**, press **L** or click **Label**, then click a free pin and enter a name. A dashed label is waiting for a partner. Click a compatible pin, choose the waiting name or type it exactly, and select **Connect**. Press **Esc** to exit label mode. You can also right-click a pin to label it directly.
- Names are case-sensitive. Each name pairs two ports of the same signal type, one input and one output. Use a splitter for branches. Click a dashed label to rename or remove it. Unpaired labels are saved with the project and do not create board cables.

#### Groups and loop detection (new in v0.3.0)

Open [Two Loops](examples/two-loops.pedalcad) and choose **Groups → Detect loops**. Check each Send and Return and the pedals in between. Choose **Apply** to group the two chains, or edit a suggestion first. PedalCAD follows a single serial audio path through effects and declared junction box links. The switcher and junction box remain available to both loops. Incomplete paths, ambiguous devices and conflicts with existing groups stay out of the suggestions.

- **Make a group** by Shift-clicking devices, pressing **Ctrl+G** and entering a name. You can also choose members directly in **Groups**.
- **Drag the group name** to move its schematic symbols together. Select the name and switch to **Board** to highlight the members. Their physical positions stay fixed.
- **Edit a group** by selecting its name and opening **Groups**. Change the name or membership, or choose **Ungroup** to keep the devices and cables in place.
- **Define a switcher** by choosing **Loop return for this send** on each audio send output in the component editor. This pairing is separate from an internal pass-through. For older definitions with matching SEND and RTN labels, check the suggested pair manually before applying.

### Board editor

**Board** shows where the same devices fit and how the cables run between their jacks. Moving a schematic symbol for readability leaves the physical layout and cable lengths unchanged.

![Sunday Set in Studio dark. Seven devices sit on a 400 × 360 mm board with nine manually routed cables. The inspector shows detachable cable and fixed lead lengths separately.](assets/sunday-board.png)

#### Optimize existing routes (new in v0.4.0)

Open [Loop Routing](examples/loop-routing.pedalcad) and choose **Board → Optimize routes**. The preview overlays the proposed paths in mint on the original amber paths. Click a changed cable to focus on it. The length and bend totals cover the changed cables and include the slack you set.

- **Choose the scope.** With nothing selected, PedalCAD checks all eligible cables. Select a cable first to work on just that cable. Select a device or a schematic group to work on the cables attached to it.
- **Compare the routes.** Switch between **Original** and **Preview**. Open **Advanced options** to change the selection, relax the per-cable length limit or allow up to two extra bends per loop to reduce projected area. Choose **Update preview** after changing an option.
- **Apply or cancel.** The project stays unchanged until you choose **Apply**. Undo the whole edit with **Ctrl+Z**. Device positions, jack assignments, cable IDs and slack stay fixed.

To try the example below, select the **Space** group in **Schematic**, switch to **Board** and choose **Optimize routes**. Under **Advanced options**, allow two extra bends and choose **Update preview**. The second loop now follows the bottom edges of Room and Echo.

![Preview of Loop Routing. The proposed return path reduces the second loop’s projected area from 416.63 to 224.51 square centimetres.](assets/loop-optimization.png)

The optimizer searches for local improvements on a flat board. It checks jack exits, plug and enclosure clearance and proximity between parallel audio and DC runs. It leaves locked, unrouted, unselected and unreviewed cables alone. Existing crossings and overlaps stay in place. It does not create new crossings or route unfinished cables.

Area comparisons require a confirmed, fully routed serial loop with a simple projection. The calculation joins jacks within each device with straight lines and omits loops through patch bays. A smaller projected area does not predict how much noise you will hear. Check the fit, actual plugs and bend radius before cutting cable.

## Portable builds

These x64 builds include Electron and run offline without installing Node.js. Extract the **entire archive** to a writable folder. Keep the executable together with its supporting files.

| Platform | Archive | After extraction |
| --- | --- | --- |
| Windows | `PedalCAD-<version>-win-x64.zip` | Open `PedalCAD\PedalCAD.exe`. Read the [Windows security notice](#windows-security-notice) first. |
| Linux | `PedalCAD-<version>-linux-x64.tar.gz` | Extract with `tar -xzf` followed by the archive name. Run `./PedalCAD/pedalcad` from the parent directory in a desktop session. |

Choose **Project → Open** and try a project in `PedalCAD/examples/`. Use **Save As** to keep your own projects outside the extracted folder. Replace the whole application folder when upgrading. Your library, preferences and recovery data stay in your OS user profile.

For local builds and the manual GitHub Actions workflow, see [Build portable archives](#build-portable-archives).

## Run from source

See [package.json](package.json) for the version of this checkout. The desktop workflow has been tested from source on Windows 11. macOS and Linux desktop testing is pending.

Use Node.js 26 with npm to match CI. The build tools also support Node.js 22.x starting at 22.22.2 and 24.x starting at 24.15.0. From a fresh checkout, run these commands in the directory containing `package.json`.

```sh
npm ci
npm start
```

In Windows PowerShell, use `npm.cmd ci` and `npm.cmd start`. The initial setup needs internet access for dependencies and the [Electron runtime](https://www.electronjs.org/docs/latest/tutorial/installation). On subsequent launches, run `npm start`.

In **Settings**, choose English, Japanese or Simplified Chinese. The app follows your system theme by default. You can also select **Paper light** or **Studio dark**.

### Windows security notice

> [!WARNING]
> PedalCAD does not yet have a publisher signature. [Microsoft Defender SmartScreen](https://learn.microsoft.com/windows/apps/package-and-deploy/smartscreen-reputation) may warn about an unfamiliar download. On Windows 11, [Smart App Control](https://support.microsoft.com/en-us/windows/security/threat-malware-protection/smart-app-control-frequently-asked-questions) may block an unsigned executable or DLL. Windows application control has blocked the extracted `PedalCAD.exe` during testing. Development builds have also triggered warnings for `electron.exe` and `dxcompiler.dll`.
>
> If a warning appears, check the file name, path and source. Keep Windows protection enabled. If you cannot verify the file, stop and use the browser preview below if the build tools are available.

### Local browser preview

After `npm ci`, run `npm run preview:offline` and open `out/PedalCAD-preview.html` in a browser. This runs the editor locally without launching Electron or starting a server. The browser keeps a separate library and recovery copy. Each save downloads a file. In-place saves and automatic `.bak` backups require the desktop app.

## Route your first cable

1. **Start with Sunday Set.** On first launch the schematic is already connected. To reopen it, click the project name in **Schematic** and choose **Open example**. To inspect the finished layout shown above, choose **Open wired board example** instead.
2. **Place two pedals.** Switch to **Board** at the top right. Drag Ember (P01) and Drift (P02) inside the silver rim, with Ember to the right of Drift. Click the background to choose a board preset or enter custom dimensions in millimetres.
3. **Choose a connection.** Thin white lines show connections awaiting a route. Select **P01 → P02** in **Cable runs** or click its white line, then press **W**. You can also press **W** first and click either connected jack.
4. **Draw the path.** Click to add bends, then click the highlighted destination jack. For a straight run, click the destination immediately. Select the cable to adjust **Extra slack**. Turn on **Plugs** to inspect clearance near the jacks.
5. **Check the result.** Drag a bend to move it, double-click a segment to add one or right-click a bend to remove it. Moving or rotating a device marks affected routes for review. Inspect the new path, then choose **Confirm path** or **Redraw**.

### Build your own schematic

- Choose **Project → New**. Click a device in the side library to add it or drag it onto the canvas. Click an output pin and a compatible input pin to connect them. Select a connection to rename or disconnect it.
- Use **Library → New component** or **Make a copy** to define your own hardware. Enter enclosure dimensions, jack coordinates measured from the upper-left corner, exit directions and any fixed lead lengths. Drag the schematic pins in the preview to adjust their positions independently.
- Select a device and use **Export JSON** to share its definition. Choose **Library → Import** to add a component file to your personal library.

### Save and export

**Project → Save** asks for a location the first time. **Save as…** switches to a new file. Each project includes the component definitions it uses, both views, locks, routes and measurements. The desktop app keeps the previous saved version in a sibling `.bak` file. Use **Project → Open** to load a project or backup. Click the project name to manage automatic recovery.

Choose **Project → Export cable list · CSV** from either view. The **Buy (mm)** column includes completed detachable runs. Fixed leads, unrouted connections and routes needing review are excluded. Internal junction-box links add no cable length.

| Sunday Set example | Length including 20 mm of slack per run |
| --- | ---: |
| Eight detachable cables | 1,880 mm |
| Glide's fixed expression lead | 145 mm of 300 mm available |
| All nine runs | 2,025 mm |

Lengths are 2D estimates from jack to jack. They omit vertical travel, plug internals and bend-radius allowances. Imported devices without jack coordinates use estimated positions and their routes stay out of the purchase total. The bundled devices are fictional. Verify actual dimensions, clearances and power requirements against your hardware.

### Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New, open or save a project | Ctrl+N, Ctrl+O, Ctrl+S |
| Save as | Ctrl+Shift+S |
| Undo or redo | Ctrl+Z, Ctrl+Shift+Z |
| Toggle label mode in Schematic | L |
| Select multiple schematic devices and open Groups | Shift+click, then Ctrl+G |
| Move, route or measure on the board | V, W, M |
| Rotate a device 90° or toggle the selected device or route lock | R, L |
| Nudge a device by 0.1 mm | Shift + arrow key |
| Fit the board and devices in view | F |
| Remove the last bend while routing or cancel | Backspace, Esc |
| Remove a selected board route while keeping the schematic connection | Delete |

Use Command in place of Ctrl on macOS. Scroll to zoom. In Move mode, drag the background to pan. Board snapping uses a 5 mm grid. Turn **Snap** off for free placement.

## Development

PedalCAD uses Electron, React, TypeScript, Vite, SVG and Zustand. The board editor supports manual routing on one flat rectangular surface. A local Web Worker optimizes existing routes. Future plans include automatic placement, automatic routing and 3D views.

```sh
npm test
npm run test:ui
npm run build
npm run test:desktop
```

The desktop test uses an isolated profile under `out/`, substitutes paths for native file dialogs and captures screenshots of both editors. Run the build before the desktop test.

### Build portable archives

**GitHub Actions.** Open **Actions → Portable packages → Run workflow** and select a branch containing [the workflow](.github/workflows/portable.yml). The Windows and Ubuntu jobs build and check their own archives. Download the two archives and their matching `.sha256` files from the run within seven days. Publishing a GitHub Release is a separate manual step.

**Local builds.** After `npm ci`, run `node node_modules/electron/install.js` once if Electron has not yet downloaded its runtime. Use the command for your host system. Packaging reuses the local Electron runtime and the system `tar` command.

| Build host | Command |
| --- | --- |
| Windows x64, PowerShell | `npm.cmd run package:win` |
| Linux x64 | `npm run package:linux` |

The archive and checksum appear in `release/`. The version comes from the current checkout, including any development suffix. Run these checks after building.

| Command | What it checks |
| --- | --- |
| `npm run test:portable` | Verify the checksum, extract the archive and check its contents. |
| `npm run test:portable -- --launch` | Also launch the extracted executable with a temporary profile. Check that the editor requests its component library and stays running. The Windows packaging job runs this check. |
| `npm run test:portable -- --desktop` | Run the editor regression suite against the extracted application code using the development Electron runtime. This requires a desktop session. |

Before publishing, launch the extracted executable on a clean machine with normal security settings. The Windows Server runner cannot establish whether Windows 11 will allow a downloaded executable to start. Check offline startup, native file dialogs, saving and reopening a project, and replacing the app without losing user data.

## How route optimization works

**The same length of cable can enclose very different areas.** In [Loop Routing](examples/loop-routing.pedalcad), all three alternatives use 711 mm for the same three audio cables, including slack. The shaded region shows the loop from the switcher through Echo and Room and back. The dashed lines close the outline between jacks.

![Loop 2 comparison. The original uses 755 mm and encloses 416.63 cm². At 711 mm the projected area is 426.13 cm² with area scoring off, 318.56 cm² by default or 224.51 cm² with two more bends.](research_reports/loop-2.svg)

PedalCAD starts with the longest detours, tries shortcuts and shifts straight segments around nearby hardware. It rejects new crossings and increases in close parallel audio and DC runs. By default, each cable must stay within its current length. Enabling two extra bends lets the return cable follow the lower edges of the two pedals. Here that saves another **94.05 cm²** of projected area at the same length.

On the board and in the preview, signal cables appear above DC cables at crossings. This drawing convention leaves the physical paths and cable lengths unchanged. The area is a geometric estimate. Actual noise depends on the electrical return paths and hardware.

Read [Optimizing existing pedalboard routes](research_reports/loop-route-optimization.md) for the scoring formula, search algorithm, reproducible example, limitations and references.

## License

[MIT](LICENSE)

The PedalCAD application icon was generated using OpenAI's image generation tools.

## Special Thanks

**GPT Astra 6.3**
