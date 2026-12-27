<p align="center"><img src="assets/icon.png" width="128" alt="Widgdows logo"></p>

# Widgdows

**Widgdows** = widgets + Windows. An open source (MIT) desktop app that gives Windows a menu bar, a dock, quick settings, search and widgets in the style of a Mac, drawn with its own names and its own art.

## What you get

- **Menu bar**: the Widgdows menu (settings, sleep, restart, lock), a menu for the app in front, Window and Go. The song that is playing, the battery, search, Control Center and the clock sit on the right. Press, drag and let go works, like on a Mac.
- **Dock**: small, floats in the middle, and its shape follows the icons when they grow under the pointer (you choose how much). Drag to reorder. Right-click an app to keep it, open it at login, rename it, change its icon, quit it or run it as administrator. Downloads fans out with your newest files. It can also be as wide as the Windows taskbar.
- **Control Center**: Wi-Fi, Bluetooth, Focus, dark mode, night light, sound, sound devices and brightness.
- **Apps**: a panel above the dock with your apps, groups and search. The Windows key opens it.
- **Search** (Win+Space or Alt+Space): apps, files, sums, settings pages and actions such as "dark mode" or "lock". Restart and shut down ask once more.
- **Overview** (Win+↑ or the top-left corner): every open window side by side. **App switcher**: hold Win and press Tab.
- **Widgets**: about 100, from clocks, weather and calendar to Discord, a calculator and your own HTML or canvas code.
- **The app** shows your desktop, live, above a little dock of its own. Widgets and layouts slide up from the bottom: drag a widget onto the desktop, or point at a layout to see it before you choose it. Click a widget to change it.
- **Settings** have their own window: the look of Widgdows and the settings of the PC (sound, displays, network, battery, keyboard and more).
- **Light and dark** follow Windows, or choose one yourself. The accent color comes from your wallpaper, or pick your own.
- **Languages**: English (default) and Danish are complete. German, Swedish and Spanish show English where a new text is not translated yet. Add your own in `locales/`.

Every shortcut can be turned off under **Apps and search**. Not possible on Windows: replacing Windows' own notifications, and showing Windows' virtual desktops in Overview.

## Coming from 0.21 or older

The first start of 0.22 moves your desktop to the new design. Your old layout is kept under **Layouts**, and the message in the window has a button that brings it back. The notch is off by default now, because the menu bar shows what is playing. Turn it on under **Live activities**.

## Live widgets

Widgets that show live data (they refresh on their own): **Discord messages**, crypto prices, Hacker News, Reddit, news feed (any RSS/Atom address), GitHub stars, exchange rate, sunrise and sunset, air quality, internet latency, latest earthquake, the space station and clipboard history. Plus small tools: focus timer, stopwatch, to-do list and sticky note. Open them under **Widgets** (*Live* and *Tools*).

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
6. In the window that opens, choose how you want to start.

### Update to a new version

1. Quit Widgdows (right-click the tray icon and choose **Quit**).
2. Download the new zip, extract it and run **Install.cmd** again. It replaces the old version and keeps your layouts.

### Uninstall

Run **Uninstall.cmd** from `%LOCALAPPDATA%\Programs\Widgdows`, or remove the app with *Settings → Apps*. Your layouts stay in `%APPDATA%\Widgdows` unless you delete that folder.

## Good to know

- Open the window from the Start menu, the tray icon or with **Ctrl+Alt+E**. Closing it keeps Widgdows running. Quit from the tray icon.
- **Ctrl+Alt+T** hides and shows the dock.
- The Windows taskbar is hidden while Widgdows runs and comes back when you quit. If it is missing, start Widgdows and quit it again.
- An icon that shows a letter means that Windows had no icon for that app.
- Something is wrong? Open **Help** in the settings, look at the diagnostics, and open an issue.

## Build from source

Requires Node.js 22.12 or newer and Windows (or Linux with Wine for the Windows build).

```bash
npm install
npm start                                          # run the app from source
npx electron-builder --win dir --publish never     # build the unpacked Windows app in dist/
```

## Contributing

Pull requests and ideas are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Widgets can be shared through the Community page in the app or by pull request to `gallery-template/`.

## License

MIT. See [LICENSE](LICENSE).

What changed in each version is on the [Releases page](../../releases).
