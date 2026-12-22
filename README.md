<p align="center"><img src="assets/icon.png" width="128" alt="Widgdows logo"></p>

# Widgdows

**Widgdows** = widgets + Windows. An open source (MIT) desktop app for Windows that gives you a macOS-style **notch**, a **dock** that replaces the taskbar, a wide **start menu** with app folders, and a desktop full of **widgets** in frosted glass. You design everything in one app: the window you open is the editor.

## Features

- **Widget gallery** with live previews. New widgets automatically match the size, colours and grid of your layout.
- **Layouts**: Mosaic (glass tiles), Island + dock, Simple, Everything. Save your own layouts under Presets.
- **Ctrl+Alt+T** shows or hides the dock. The notch only appears on the desktop, not over apps.
- **Dock** that replaces the Windows taskbar. It is centred on the screen, grows and shrinks with the number of open apps, and you can drag apps to reorder them. Right-click an app in the start menu to pin it to the dock. A ▲ button lists apps running in the background.
- **Notch** at the top of the screen, on top of all apps. It unfolds when you touch the top of the screen, shows music and the time, and can hold a tray for files.
- **Start menu** opened with the Windows key: search, pinned apps, app folders, list view and power buttons.
- **Custom widgets** in HTML, with presets, styles, shapes, angles and colours. Combine widgets into one group.
- **Frosted glass** from your Windows wallpaper or a snapshot of your screen.
- **Languages**: English (default), Danish, German, Swedish and Spanish. Add your own in `locales/`.
- **Multi-monitor** support.

## Widgdows OS features (0.17)

The same desktop as Widgdows OS, on Windows. Each one can be turned off in **Settings → Desktop & Dock**.

- **Menu bar menus that work**: the logo opens the system menu (About, System Settings, Software Update, Sleep, Restart, Shut Down, Lock Screen, Log Out; the last three ask once more). The app name and **Window** menu hide, quit, minimize or zoom the app in front, and open Overview, all apps, Search or the widget editor. **Apps** and **Files** sit next to them, and a search icon on the right.
- **Overview** (Win+↑, the top-left hot corner, or Window → Overview): every open window side by side as a live picture. Click one to go to it, × closes it, Esc goes back.
- **Apps**: all your apps as big icons on full-screen pages. Type to filter, scroll or use the arrow keys for the next page. With a menu bar in your layout, the Windows key and the dock's start button open it.
- **Search** (Win+Space): apps, files in your user folders, sums (12*4 → Enter copies 48) and the web.
- **App switcher** (hold Win, press Tab; Shift+Tab goes back): let go of Win to switch.
- **Dock magnification**: icons grow smoothly under the pointer.
- **Dock the size of the Windows taskbar** (0.17.1): full width, 48 px, on the bottom edge, so apps fit exactly as with the Windows taskbar. Turn it off under Taskbar in the editor for the floating macOS dock.
- **macOS-style motion**: Overview flies every window from where it really is into the grid and back when it closes, Apps zooms in and out, Search and menus fade, and an app you start from the dock bounces.

Not possible on Windows: replacing Windows' own notifications (they stay at the bottom right), Windows' virtual desktops in Overview, and the real Windows taskbar's system tray.

## Liquid Glass (0.21)

The whole app is drawn as clear glass that bends what is behind it at the rim.

- **The editor** has floating panels over your own wallpaper: sections on the left, your screen in the middle, settings on the right.
- **Turn your own layout into glass** with one button in **Presets**. Your old look is saved there first. **Liquid Glass** is also a new ready-made layout.
- **Dock, menu bar, menus, Quick Settings, Search, Start menu and app switcher** are glass too. Menus show what is really behind them: Widgdows takes one picture of the screen as the menu opens (without itself in it), and keeps it only in memory.
- **Text stays readable**: glass over a bright spot gets a little darker by itself.
- Prefer another colour? **Settings → Desktop & Dock** has Liquid Glass, Grey, Burgundy, True Black and Light.

## Make it yours (0.18)

- **Face**: a widget with dot-matrix eyes that blink and look at your pointer.
- **Code your own (canvas)**: write `function render(ctx, frame)` and it draws about 60 times a second. It runs in a sandbox with no access to your files, Widgdows or the internet, so you can paste code an AI wrote for you.
- **Colours**: Liquid Glass, Grey, Burgundy, True Black or Light for the menu bar, dock, menus, Quick Settings, Search and the app switcher (Settings → Desktop & Dock).
- **Alt+Space** opens Search too.

## Live widgets (0.10)

Widgets that show live data (they refresh on their own): **Discord messages**, crypto prices, Hacker News, Reddit, news feed (any RSS/Atom address), GitHub stars, exchange rate, sunrise and sunset, air quality, internet latency, latest earthquake, the space station and clipboard history. Plus small tools: focus timer, stopwatch, to-do list and sticky note. Open them from **+ Add widget** (the *Live* and *Tools* tabs), or start from the new **Live dashboard** layout.

**Discord messages** use your own Discord bot (reading someone's personal account or DMs is against Discord's rules, so that is not supported):
1. Create an application and bot at discord.com/developers, turn on *Message Content Intent*, and invite the bot to your server.
2. In Discord, turn on Developer Mode (Settings > Advanced), right-click a channel and choose *Copy ID*.
3. Add the widget, paste the bot token and the channel ID(s) in its settings. The token is stored encrypted on your PC only and is never written to the layout file.

## Install (Windows 10/11)

Widgdows is not signed yet, so Windows shows a warning the first time. That is expected.

1. Go to the [Releases page](../../releases) and download **Widgdows-Windows-x.y.z.zip**.
2. Right-click the zip file and choose **Extract All…**. Extract it to a normal folder, for example `Downloads\Widgdows`. Do not run it from inside the zip.
3. Open the extracted folder and double-click **Install.cmd**.
4. If Windows shows **"Windows protected your PC"**, click **More info**, then **Run anyway**.
5. The installer copies Widgdows to `%LOCALAPPDATA%\Programs\Widgdows`, adds shortcuts on the desktop and in the Start menu, and starts the app.
6. In the window that opens, choose a starting layout, for example **Mosaic (glass tiles)**.

### Update to a new version

1. Quit Widgdows (right-click the tray icon and choose **Quit**).
2. Download the new zip, extract it and run **Install.cmd** again. It replaces the old version and keeps your layouts.

### Uninstall

Run **Uninstall.cmd** from `%LOCALAPPDATA%\Programs\Widgdows`, or remove the app with *Settings → Apps*. Your layouts stay in `%APPDATA%\Widgdows` unless you delete that folder.

## Opening the editor

- Start **Widgdows** from the Start menu or the desktop, or
- click the tray icon, or
- press **Ctrl+Alt+E**.

Closing the window keeps Widgdows running in the tray. Use **Quit** in the window or the tray menu to close it completely.

## Taskbar and Windows key

- **Taskbar → Keep the dock always in front of apps** keeps the dock above everything. It is on by default.
- **Taskbar → Remove the Windows taskbar completely** hides the Windows taskbar while Widgdows runs. It returns when you quit.
- **Windows key** opens the custom start menu. If it does not work on your PC, press **Ctrl+Alt+Space** instead, or turn the feature off under the **Start menu** tab.
- If the taskbar goes missing, quit Widgdows and start it again. The taskbar comes back when the app closes.

## Troubleshooting

- **Icons are blank or show a letter:** Windows did not give Widgdows an icon for that app. The letter is the first letter of the app's name.
- **Dock is not centred:** Turn on **Keep the dock centred on the screen** under the **Taskbar** tab.
- **Nvidia overlay in the bottom bar:** That is the GeForce Experience overlay. Turn it off in GeForce Experience under *Settings → In-Game Overlay*.
- **Something else is wrong:** open the **Help** tab and use the diagnostics, then open an issue.

## Build from source

Requires Node.js 20 or newer and Windows (or Linux with Wine for the Windows build).

```bash
npm install
npm start                                          # run the app from source
npx electron-builder --win dir --publish never     # build the unpacked Windows app in dist/
```

## Contributing

Pull requests and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Widgets can be shared through the gallery in the app or by pull request to `gallery-template/`.

## License

MIT. See [LICENSE](LICENSE).

## New in 0.11

- **Calculator** (own parser, no `eval`), **GPU usage** (NVIDIA via `nvidia-smi`, other GPUs via the Windows 3D-engine counter), top processes, counter, dice / coin, quote of the day, breathing guide, "on this day", stocks (Stooq, display only), UV index and wind.
- **14 finishes** per widget (Style → Finish): glossy, frosted, soft 3D, brushed metal, holographic, film grain, neon glow, retro CRT, aurora, shimmer, blueprint grid, candy stripes, carbon fiber, outline.
- **Start tour** with all keyboard shortcuts (first start, once after this update, and Help → Start tour).
- New built-in layout "My screen" replaces "Zen".
- Updates are plain files: extract the update zip over the install folder (`%LOCALAPPDATA%\Programs\Widgdows`) and replace.

### 0.11.1

- Easier Discord setup: after pasting the bot token, Widgdows shows an "Add the bot to my server" button and a list of the servers/channels the bot can see (no more copying channel IDs).

## New in 0.12

- **Quick Settings** in the dock (sliders icon): speaker and microphone volume and mute, choose the output and input device, screen brightness (laptop screens via WMI, external monitors via DDC/CI), and shortcuts to Wi-Fi, Bluetooth, Night light and Focus.
- **macOS-style Settings window** (Settings tab → macOS look, or Ctrl+Alt+I): sound, displays, light/dark mode, transparency, wallpaper and Widgdows options work directly; other pages open the matching Windows Settings page. It does not replace the Windows Settings app itself (Win+I still opens Windows' own).
- The red/yellow/green window buttons are back as an option (Settings tab → macOS look), off by default.
- The background-apps list in the dock keeps its scroll position.

## New in 0.13

- 11 new widgets: flip clock, word clock, LED clock, tear-off calendar, activity rings (CPU/RAM/GPU), habit tracker, goal progress, live age, magic 8-ball, word of the day and a paper note.
- Red app theme and a cleaner editor (segmented tabs, focus rings, red accents in gallery, tour and Quick Settings).
- Win+I opens the Widgdows Settings window when "macOS-style Settings" is on.
- The window buttons option is also in the Taskbar tab. The background-apps list keeps its scroll position even when the dock redraws.

### 0.13.1

- The Widgdows Settings window now changes settings itself: Wi-Fi on/off and connect to known networks, Bluetooth on/off, notifications on/off, power mode and screen/sleep timers, mouse speed, button swap and scroll lines, key repeat, animation effects, camera/microphone/location access, file extensions and hidden files, accent color on Start/taskbar, storage overview, and Widgdows' own options (start with Windows, glass, language).

### 0.13.2

- 4 new built-in layouts: Studio, Retro, Gamer and Cozy (with the new widgets and finishes).
- Finishes reworked so they show on both light and dark widgets, with clickable previews in Style and "Use this finish on all widgets".
- The background-apps list is now its own window layer, so it never jumps back to the top.

## New in 0.14

- **School** layout: timetable (shows the current and next lesson), calculator, homework list, focus timer, countdown to the holidays, calendar, weather and notes.
- **macOS-style widgets**: clock, calendar, weather, batteries & usage, reminders and notes — plus a **macOS (Liquid glass)** layout.
- **Liquid glass** finish: clear glass with a bright, curved rim and a specular highlight.

### 0.14.1

- Buttons on desktop-attached widgets (calculator, timers, to-do, habits, reminders, dice …) can now be clicked. A small mouse hook takes clicks on the desktop that land on a widget button and passes them to the widget; clicks anywhere else still reach the desktop icons.

## New in 0.15

- Quick Settings: Wi-Fi and Bluetooth tiles now switch the radios on and off; sound errors are written to debug.log.
- Start menu colors: 8 color themes, your own background/accent/text colors and finishes (Liquid glass, frosted, glossy, neon).
- macOS-style window animations for Widgdows' own windows (editor and Settings): grow in when opening, shrink away when closing, and a "genie" into the dock when minimizing. Can be turned off under Settings → macOS look.
- New widgets: CPU & RAM graph, New Year countdown, Stocks (macOS), lock-screen clock, gradient clock.
- New layouts: Lock screen and System monitor.

### 0.15.1

- Genie effect for every window: when any app is minimized it is squeezed into the dock like on macOS (DWM thumbnail). Windows' own minimize/maximize animation is switched off only while Widgdows runs. Toggle: Settings → macOS look.
- Night light on/off in Quick Settings and in the Settings window (Displays).
- New widgets: day/week/month/year rings, sun arc, world clock list. New layout: Daylight.

### 0.15.2

- Fixed Quick Settings: long answers from the sound and system scripts were wrapped by PowerShell and could not be read, so the device lists, brightness and the Wi-Fi/Bluetooth/Night light state never arrived. Only the short volume message got through.
- New widgets: quick toggles (Wi-Fi, Bluetooth, Night light, mute) and a big date. New layout: Control Center.

### 0.15.3

- Right-click an app in the dock: open / new window, pin to or unpin from the taskbar (dock), pin to or unpin from Start, open file location, minimize and close.
- Ctrl+Alt+T with two screens: the dock layer is no longer moved off-screen when hidden (that put it on the other monitor with the wrong scaling and made widgets jump), and only one window updates the taskbar area.
- New widgets: weekend countdown and workday/school-day progress.

### 0.15.4

- "Run as administrator" in the dock's right-click menu (Windows asks with its own UAC prompt).
- Wallpaper Engine: the Start menu and frosted widgets now use the preview picture of your current Wallpaper Engine wallpaper automatically (found through Steam), so they work even when the Windows wallpaper can't be changed. The Start menu tab also has "picture behind the glass" buttons and a color-only option.
- New widget: days since. New layout: Clear (no boxes).

### 0.15.5

- Faster start: the helper scripts compile their C# code only once and keep it in `%APPDATA%\Widgdows\pscache`. Before, every start (also right after turning on the PC) ran the C# compiler about ten times at once.
- Helpers that are not needed to show the widgets (genie effect, desktop clicks) start a few seconds later.
- debug.log now records how long Windows had been on when Widgdows started, and how long Widgdows took to get ready.

### 0.15.6

- Fixed: with the dock shown (also after Ctrl+Alt+T) the top layer on a second screen caught every click, so apps there could not be clicked. The layer now always stays click-through except over a button.

### 0.15.7

- Maximized apps now stop above the dock: the work area is reserved for the dock (also with an auto-hiding Windows taskbar) and set again whenever Windows resets it. When the dock is hidden with Ctrl+Alt+T, the space is given back.
- New widgets: countdowns list and focus.

### 0.15.8

- The dock now registers as a real Windows app bar (like the taskbar itself), so Windows keeps its space free. Maximized apps stop above the dock without jumping up and down. A replaced Windows taskbar is set to auto-hide so its space is not reserved twice.

### 0.15.9

- Date fields (years old, days since, goal, countdown, birthday) are now day / month / year pickers. The calendar popup of a normal date field did not open in the editor's glass window, so the date could not be changed.
- New widget: next birthday.

## New in 0.16

- New island look **Pulse**: one slim black pill with an animated equalizer, song title and artist on the left, the time left of the song in orange, a divider and the clock on the right. It grows a little with a springy motion when the mouse is over it. Existing islands switch to it once; Notch tab → Look → Classic brings the old one back.
- Fixed: long song titles could be cut into two lines by PowerShell, so the song info did not arrive.

### 0.16.1

- The Pulse island now really grows when the mouse is over it. The hover effect sat on the pill inside, which is redrawn every second (the time left counts down) and lost the hover; it is now on the island's own box.

### 0.16.2

- New widget: macOS-style menu bar (logo opens Start, the active app's name, File/Edit/View/Window/Help, battery, Wi-Fi, sound, date and clock). The macOS layout now has it across the top with the Pulse island in the middle, like the notch in the Mac menu bar.
- New widget: Pulse bar – the Pulse island as a normal widget you can place and size anywhere.
- The island of the built-in layouts is centered again.

### 0.16.3

- New layout: macOS simple – menu bar, Pulse island, calendar, weather, a picture, clock, reminders and notes in Liquid glass.

### 0.16.4

- The Pulse island is now a notch: it hangs from the top edge of the screen. While nothing is playing it hides above the screen; move the mouse to the top edge above it and it slides down with the clock.
- Apps also make room for the macOS menu bar widget: it is registered as a Windows app bar at the top (like the dock at the bottom), when the menu bar sits at the top of the main screen.

### 0.16.5

- The Pulse island opens into a bigger island when the mouse is over it: album art, title and artist, a progress bar with time played and time left, and buttons for shuffle, previous, play/pause, next and repeat (shuffle and repeat through Windows' media controls, for players that support them).
- Hiding the island while nothing plays is now a setting (Notch tab → "Hide when nothing is playing"), off by default.

### 0.16.6

- With a menu bar widget, Quick Settings (Wi-Fi/sound icons) and the notification bell sit in the menu bar and open from there; without one they stay in the dock. The menu bar now lies on top of apps so it can be clicked.

### 0.16.7

- Bigger icons and text in the menu bar.
- The menu bar shows the app that really is in front (Windows Store apps by their title instead of "ApplicationFrameHost").

## New look (0.19)
- Dot-matrix numbers on the island and big clocks (Doto font, SIL OFL; switch off in Settings > Desktop & Dock). Burgundy is the default colour theme for new installs.
- The island's player shows a live waveform of what Windows is playing (sound-only loopback capture; no screen video is kept). Its bars follow the music.
- Watch face widget you can take apart: pick the dial, hands, colour, seconds and date; hover it to see the parts come apart in 3D.

## The new look (0.20)
- The app's own windows (editor, Settings, Start) use the new style: near-black glass with burgundy light, dot-matrix headings and numbered sections.
- The menu bar has four looks (Classic, Floating, Islands, Pills) and three materials (Glass, Frosted, Solid).
- New starter layout **Nocturne** (Presets): dot-matrix clock, take-apart watch, face, player and a pill menu bar.
- 0.19.1 fixed a black screen on start; CI now checks the real Windows screen stays visible.
