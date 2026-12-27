# Tells Widgdows which program windows are open, where they are and which one is in front: one JSON line whenever something changes.
# Windows itself says when (SetWinEventHook), so nothing is polled hard and the dock follows at once.
# stdin: "watch 1" / "watch 0" while a Widgdows menu is open: then every mouse press is reported too ({"down":[x,y]}), so the menu can close when you click in another app.
param([int]$SelfPid = 0)
$log = Join-Path $env:APPDATA 'Widgdows\debug.log'
try { New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null } catch {}
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'windows' @() @"
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading;
namespace W3 {
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int cbSize; public RC rcMonitor; public RC rcWork; public uint dwFlags; }
  [StructLayout(LayoutKind.Sequential)] public struct MSG { public IntPtr h; public uint m; public IntPtr w; public IntPtr l; public uint t; public PT p; }
  public delegate bool EP(IntPtr h, IntPtr l);
  public delegate void WE(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint thread, uint time);
  public class App { public string Name = "", Path = "", Title = ""; }
  public static class Program {
    [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr p, EP cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RC r, int sz);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int sz);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern IntPtr GetKeyboardLayout(uint thread);
    static string Kb(uint thread) { try { string n = new System.Globalization.CultureInfo((int)(GetKeyboardLayout(thread).ToInt64() & 0xFFFF)).Name; int i = n.LastIndexOf('-'); string c = i < 0 ? n : n.Substring(i + 1); return c.Length == 2 ? c : ""; } catch { return ""; } }
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr m, ref MI mi);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint a, uint b, IntPtr mod, WE cb, uint pid, uint thread, uint flags);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
    [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref MSG m);
    [DllImport("user32.dll")] static extern IntPtr SetTimer(IntPtr h, IntPtr id, uint ms, IntPtr cb);
    [DllImport("user32.dll")] static extern bool KillTimer(IntPtr h, IntPtr id);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
    [DllImport("user32.dll")] static extern bool GetPhysicalCursorPos(out PT p);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint a, bool i, uint pid);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr h, uint f, StringBuilder s, ref int n);

    static int self; static string log, lastInfo = "", last = "", bg = ""; static DateTime bgAt = DateTime.MinValue;
    static StreamWriter o; static IntPtr soon = IntPtr.Zero, watch = IntPtr.Zero; static bool wasDown; static WE hook;
    static Dictionary<uint, App> apps = new Dictionary<uint, App>();
    static readonly HashSet<string> Skip = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "TextInputHost", "ShellExperienceHost", "SearchHost", "StartMenuExperienceHost", "LockApp" };
    static readonly HashSet<string> SkipBg = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { "Widgdows", "powershell", "pwsh", "conhost", "WmiPrvSE", "RuntimeBroker", "dllhost", "svchost", "explorer" };

    static void Log(string m) { try { File.AppendAllText(log, DateTime.Now.ToString("HH:mm:ss") + " " + m + "\r\n"); } catch { } }
    static string Text(IntPtr h, int n) { var s = new StringBuilder(n); GetWindowText(h, s, n); return s.ToString(); }
    static string Class(IntPtr h) { var s = new StringBuilder(96); GetClassName(h, s, 96); return s.ToString(); }
    static string Q(string s) {
      var b = new StringBuilder("\""); foreach (char c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32 || char.IsSurrogate(c)) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); }
      return b.Append('"').ToString();
    }
    static App Of(uint pid) { // name, path and the name people know it by ("Google Chrome"); asked once per program
      App a; if (apps.TryGetValue(pid, out a)) return a; a = new App();
      IntPtr p = OpenProcess(0x1000, false, pid); if (p != IntPtr.Zero) { var s = new StringBuilder(1024); int n = 1024; if (QueryFullProcessImageName(p, 0, s, ref n)) a.Path = s.ToString(); CloseHandle(p); }
      if (a.Path != "") { a.Name = Path.GetFileNameWithoutExtension(a.Path); try { a.Title = (FileVersionInfo.GetVersionInfo(a.Path).FileDescription ?? "").Trim(); } catch { } }
      else try { a.Name = Process.GetProcessById((int)pid).ProcessName; } catch { }
      apps[pid] = a; return a;
    }
    static bool Shell(string c) { return c == "Progman" || c == "WorkerW" || c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd"; }

    static string Snapshot() {
      var list = new StringBuilder("["); var z = new StringBuilder(); var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase); bool first = true;
      EnumWindows((h, l) => {
        if (!IsWindowVisible(h)) return true;
        int ex = GetWindowLong(h, -20), st = GetWindowLong(h, -16); if ((ex & 0x80) != 0) return true;
        string title = Text(h, 260); if (title == "") return true;
        int cloaked; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
        string c = Class(h); if (Shell(c) || c.StartsWith("Windows.UI.") || c.Contains("XamlExplorerHost") || c.Contains("XamlIsland")) return true;
        uint pid; GetWindowThreadProcessId(h, out pid); bool own = pid == (uint)self; if (own && !title.StartsWith("Widgdows Editor")) return true;
        App a = Of(pid); if (Skip.Contains(a.Name)) return true;
        if (!own && (GetWindow(h, 4) == IntPtr.Zero || (ex & 0x40000) != 0) && (a.Name.ToLowerInvariant() != "explorer" || c == "CabinetWClass")) {
          if (c == "ApplicationFrameWindow") EnumChildWindows(h, (ch, x) => { uint cp; GetWindowThreadProcessId(ch, out cp); if (cp != pid) { App b = Of(cp); if (b.Path.IndexOf("\\WindowsApps\\", StringComparison.OrdinalIgnoreCase) >= 0) { a = b; return false; } } return true; }, IntPtr.Zero); // a Store app: the window belongs to a host, the app sits inside it
          seen.Add(a.Name);
          list.Append(first ? "" : ",").Append("{\"hwnd\":").Append(h.ToInt64()).Append(",\"name\":").Append(Q(a.Name)).Append(",\"title\":").Append(Q(title)).Append(",\"path\":").Append(Q(a.Path)).Append(",\"app\":").Append(Q(a.Title)).Append(",\"vis\":true}"); first = false;
        }
        if (IsIconic(h) || (!own && (st & 0xC00000) != 0xC00000)) return true;
        RC r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r); if (r.R - r.L < 200 || r.B - r.T < 100) return true;
        z.Append(z.Length > 0 ? "," : "").Append("{\"h\":").Append(h.ToInt64()).Append(",\"l\":").Append(r.L).Append(",\"t\":").Append(r.T).Append(",\"r\":").Append(r.R).Append(",\"b\":").Append(r.B).Append(",\"m\":").Append(IsZoomed(h) ? "true" : "false").Append(",\"o\":").Append(own ? "true" : "false").Append('}');
        return true;
      }, IntPtr.Zero);
      if ((DateTime.UtcNow - bgAt).TotalSeconds > 15) { bg = Background(seen); bgAt = DateTime.UtcNow; }
      IntPtr f = GetForegroundWindow(); bool fs = false, desk = true; string info = "none", kb = "";
      if (f != IntPtr.Zero) {
        string c = Class(f); RC r; GetWindowRect(f, out r); uint pid; kb = Kb(GetWindowThreadProcessId(f, out pid)); var mi = new MI(); mi.cbSize = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(MonitorFromWindow(f, 2), ref mi); RC b = mi.rcMonitor;
        bool sh = Shell(c), own = pid == (uint)self;
        fs = !sh && !own && r.L <= b.L && r.T <= b.T && r.R >= b.R && r.B >= b.B && !IsZoomed(f); // a maximised window also covers the screen (its invisible frame sticks out), but it is not full screen
        desk = sh || own; info = "class=" + c + " window=" + r.L + "," + r.T + "," + r.R + "," + r.B + " screen=" + b.L + "," + b.T + "," + b.R + "," + b.B + " pid=" + pid + " full=" + fs;
      }
      if (info != lastInfo) { lastInfo = info; Log("foreground: " + info); }
      return list.Append(first ? "" : ",").Append("{\"hwnd\":0,\"name\":\"__z__\",\"z\":[").Append(z).Append("]},{\"hwnd\":0,\"name\":\"__fs__\",\"fs\":").Append(fs ? "true" : "false").Append(",\"desk\":").Append(desk ? "true" : "false").Append(",\"kb\":").Append(Q(kb)).Append(",\"fg\":").Append(f.ToInt64()).Append('}').Append(bg).Append(']').ToString();
    }
    static string Background(HashSet<string> seen) { // programs without a window (Wallpaper Engine, tray programs)
      var b = new StringBuilder(); var alive = new HashSet<uint>(); int n = 0; string win = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
      foreach (Process p in Process.GetProcesses()) { using (p) {
        uint id = (uint)p.Id; alive.Add(id); string nm = p.ProcessName; if (n >= 40 || id == (uint)self || seen.Contains(nm) || SkipBg.Contains(nm) || Skip.Contains(nm)) continue;
        App a = Of(id); if (a.Path == "" || a.Path.StartsWith(win, StringComparison.OrdinalIgnoreCase)) continue;
        if (a.Path.IndexOf("Program Files", StringComparison.OrdinalIgnoreCase) < 0 && a.Path.IndexOf("AppData", StringComparison.OrdinalIgnoreCase) < 0 && a.Path.IndexOf("\\Users\\", StringComparison.OrdinalIgnoreCase) < 0) continue;
        seen.Add(nm); n++; b.Append(",{\"hwnd\":0,\"name\":").Append(Q(nm)).Append(",\"title\":\"\",\"path\":").Append(Q(a.Path)).Append(",\"app\":").Append(Q(a.Title)).Append(",\"vis\":false,\"bg\":true}");
      } }
      foreach (uint id in new List<uint>(apps.Keys)) if (!alive.Contains(id)) apps.Remove(id);
      return b.ToString();
    }
    static void Emit() { try { string s = Snapshot(); if (s != last) { last = s; o.WriteLine(s); } } catch (IOException) { Environment.Exit(0); } catch (Exception e) { Log("windows: " + e.Message); } }
    static void Later() { if (soon == IntPtr.Zero) soon = SetTimer(IntPtr.Zero, IntPtr.Zero, 60, IntPtr.Zero); } // many events at once become one line

    public static void Run(int selfPid, string logFile) {
      self = selfPid; log = logFile; o = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); o.AutoFlush = true; Log("windows.ps1 started");
      uint me = GetCurrentThreadId();
      var rd = new Thread(() => { string l; while ((l = Console.In.ReadLine()) != null) if (l.StartsWith("watch ")) PostThreadMessage(me, 0x8000, new IntPtr(l.EndsWith("1") ? 1 : 0), IntPtr.Zero); Environment.Exit(0); }); rd.IsBackground = true; rd.Start(); // Widgdows is gone when its end of the pipe closes
      hook = (k, ev, h, obj, child, th, tm) => { if (obj == 0 && child == 0) Later(); };
      foreach (var r in new uint[][] { new uint[] { 3, 3 }, new uint[] { 0xB, 0xB }, new uint[] { 0x16, 0x17 }, new uint[] { 0x8001, 0x8003 } }) SetWinEventHook(r[0], r[1], IntPtr.Zero, hook, 0, 0, 2);
      Emit(); IntPtr slow = SetTimer(IntPtr.Zero, IntPtr.Zero, 1000, IntPtr.Zero); MSG m; // once a second: things Windows sends no event for (a new title, maximised). Only sent on when something changed
      while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) {
        if (m.m == 0x8000) { bool on = m.w != IntPtr.Zero; if (on && watch == IntPtr.Zero) { wasDown = true; watch = SetTimer(IntPtr.Zero, IntPtr.Zero, 15, IntPtr.Zero); } else if (!on && watch != IntPtr.Zero) { KillTimer(IntPtr.Zero, watch); watch = IntPtr.Zero; } }
        else if (m.m == 0x113 && watch != IntPtr.Zero && m.w == watch) {
          bool d = ((GetAsyncKeyState(1) | GetAsyncKeyState(2)) & 0x8000) != 0; if (d && !wasDown) { PT p; if (GetPhysicalCursorPos(out p)) try { o.WriteLine("{\"down\":[" + p.X + "," + p.Y + "]}"); } catch { Environment.Exit(0); } } wasDown = d;
        }
        else if (m.m == 0x113 && soon != IntPtr.Zero && m.w == soon) { KillTimer(IntPtr.Zero, soon); soon = IntPtr.Zero; Emit(); }
        else if (m.m == 0x113 && m.w == slow) Emit();
        else DispatchMessage(ref m);
      }
    }
  }
}
"@
[W3.Program]::Run($SelfPid, $log)
