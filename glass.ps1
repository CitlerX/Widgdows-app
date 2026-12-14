# Gives other windows a glass backdrop and rounded corners (Windows 11): sets the DWM backdrop type and corner preference on every normal window.
# Where an app draws its own opaque content the glass only shows in the title bar / frame area. The mode comes from a small file (acrylic, mica or off).
param([int]$SelfPid = 0, [string]$ModeFile = '')
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'glass' @() @"
using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class GL {
  public delegate bool EP(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int cbSize; public RC rcMonitor; public RC rcWork; public uint dwFlags; }
  [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MI mi);
  [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int sz);
  public static HashSet<long> Done = new HashSet<long>();
  // returns the number of windows changed; backdrop: 0 auto, 2 mica, 3 acrylic
  public static int Apply(int selfPid, int backdrop, bool all) {
    int n = 0;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h)) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;       // tool windows
      if (GetWindowTextLength(h) == 0) return true;
      if ((GetWindowLong(h, -16) & 0xC00000) != 0xC00000) return true; // only ordinary windows with a title bar: never Start, search, flyouts or other shell surfaces
      uint pid; GetWindowThreadProcessId(h, out pid); if ((int)pid == selfPid) return true;
      var c = new StringBuilder(64); GetClassName(h, c, 64); string cn = c.ToString();
      if (cn.StartsWith("Windows.UI.") || cn.Contains("XamlExplorerHost") || cn.Contains("XamlIsland") || cn == "ApplicationFrameWindow" || cn == "ForegroundStaging" || cn == "MultitaskingViewFrame" || cn == "TaskSwitcherWnd" || cn == "Shell_InputSwitchTopLevelWindow") return true;
      if (cn == "Progman" || cn == "WorkerW" || cn == "Shell_TrayWnd" || cn == "Shell_SecondaryTrayWnd" || cn == "NotifyIconOverflowWindow") return true;
      RC r; GetWindowRect(h, out r); MI mi = new MI(); mi.cbSize = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(MonitorFromWindow(h, 2), ref mi);
      if (r.L <= mi.rcMonitor.L && r.T <= mi.rcMonitor.T && r.R >= mi.rcMonitor.R && r.B >= mi.rcMonitor.B && (GetWindowLong(h, -16) & 0xC00000) == 0) return true; // fullscreen: leave games and video alone
      long key = h.ToInt64(); if (all && Done.Contains(key)) return true;
      int corner = 2, bd = backdrop;                                // DWMWCP_ROUND
      DwmSetWindowAttribute(h, 33, ref corner, 4);                  // DWMWA_WINDOW_CORNER_PREFERENCE
      DwmSetWindowAttribute(h, 38, ref bd, 4);                      // DWMWA_SYSTEMBACKDROP_TYPE
      Done.Add(key); n++; return true;
    }, IntPtr.Zero);
    return n;
  }
  public static void Reset() { Done.Clear(); }
}
"@
$last = ''
while ($true) {
  try {
    $m = 'acrylic'; if ($ModeFile -and (Test-Path -LiteralPath $ModeFile)) { $m = (Get-Content -LiteralPath $ModeFile -Raw).Trim() }
    if ($m -ne $last) { [GL]::Reset(); $last = $m }
    $bd = switch ($m) { 'mica' { 2 } 'acrylic' { 3 } default { 0 } }
    [GL]::Apply($SelfPid, $bd, $true) | Out-Null
  } catch {}
  Start-Sleep -Seconds 2
}
