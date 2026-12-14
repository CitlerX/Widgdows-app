# Controls the Windows taskbar. Reads one JSON line at a time from stdin:
# {"autohide":true,"align":"keep|left|center","state":0-4,"color":<AABBGGRR som int>}  eller {"restore":true}
# When Widgdows closes (stdin closes), the taskbar is restored automatically.
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'taskbar' @() @"
using System; using System.Runtime.InteropServices;
public class TB {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] public struct APPBARDATA { public int cbSize; public IntPtr hWnd; public uint cb; public uint edge; public RECT rc; public int lParam; }
  [StructLayout(LayoutKind.Sequential)] public struct ACCENT { public int State; public int Flags; public int Color; public int Anim; }
  [StructLayout(LayoutKind.Sequential)] public struct WCAD { public int Attr; public IntPtr Data; public int Size; }
  [DllImport("shell32.dll")] public static extern UIntPtr SHAppBarMessage(uint msg, ref APPBARDATA d);
  [DllImport("user32.dll")] public static extern IntPtr FindWindowEx(IntPtr p, IntPtr after, string c, string w);
  [DllImport("user32.dll")] public static extern int SetWindowCompositionAttribute(IntPtr h, ref WCAD d);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr h);
  public static void Ctl(IntPtr h, string a) { // the red / yellow / green buttons: close, minimise, maximise or restore
    if (a == "close") PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero);
    else if (a == "min") PostMessage(h, 0x112, new IntPtr(0xF020), IntPtr.Zero);
    else if (a == "max") PostMessage(h, 0x112, new IntPtr(IsZoomed(h) ? 0xF120 : 0xF030), IntPtr.Zero);
  }
  public static void Focus(IntPtr h) { keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, 2, UIntPtr.Zero); if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); }
  public static void Visible(bool v) { // hide/show the taskbar windows themselves (all screens)
    foreach (string cls in new string[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" }) {
      IntPtr h = FindWindowEx(IntPtr.Zero, IntPtr.Zero, cls, null);
      while (h != IntPtr.Zero) { if (IsWindowVisible(h) != v) ShowWindow(h, v ? 5 : 0); h = FindWindowEx(IntPtr.Zero, h, cls, null); } // only when it changes: repeated calls make Explorer re-arrange the desktop icons
    }
  }
  [StructLayout(LayoutKind.Sequential)] public struct WR { public int l, t, r, b; }
  [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, uint u, ref WR r, uint f);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  public static void Aware() { try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { } }
  public static int ScreenH() { return GetSystemMetrics(1); }
  // The dock as a real app bar: Windows itself then keeps the space free for it, so maximized apps stop above the dock
  [StructLayout(LayoutKind.Sequential)] public struct ABD { public int cbSize; public IntPtr hWnd; public uint cb; public uint edge; public RECT rc; public IntPtr lParam; }
  [DllImport("shell32.dll", EntryPoint = "SHAppBarMessage")] static extern UIntPtr ABM(uint msg, ref ABD d);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateWindowEx(int ex, string cls, string name, int style, int x, int y, int w, int h, IntPtr p, IntPtr m, IntPtr inst, IntPtr par);
  static IntPtr bar = IntPtr.Zero; static bool barOn;
  public static void Reserve(int px) {
    if (px <= 0) { if (barOn) { var r0 = new ABD(); r0.cbSize = Marshal.SizeOf(r0); r0.hWnd = bar; ABM(1, ref r0); barOn = false; } return; }
    if (bar == IntPtr.Zero) bar = CreateWindowEx(0x80, "STATIC", "Widgdows dock", 0, 0, 0, 0, 0, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
    var d = new ABD(); d.cbSize = Marshal.SizeOf(d); d.hWnd = bar;
    if (!barOn) { ABM(0, ref d); barOn = true; }
    int sw = GetSystemMetrics(0), sh = GetSystemMetrics(1);
    d.edge = 3; d.rc.l = 0; d.rc.r = sw; d.rc.t = sh - px; d.rc.b = sh;
    ABM(2, ref d); d.rc.t = d.rc.b - px; ABM(3, ref d);
  }
  // The macOS layout's menu bar: a second app bar along the top, so maximized apps start below it
  static IntPtr barTop = IntPtr.Zero; static bool barTopOn;
  public static void ReserveTop(int px) {
    if (px <= 0) { if (barTopOn) { var r0 = new ABD(); r0.cbSize = Marshal.SizeOf(r0); r0.hWnd = barTop; ABM(1, ref r0); barTopOn = false; } return; }
    if (barTop == IntPtr.Zero) barTop = CreateWindowEx(0x80, "STATIC", "Widgdows menu bar", 0, 0, 0, 0, 0, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero);
    var d = new ABD(); d.cbSize = Marshal.SizeOf(d); d.hWnd = barTop;
    if (!barTopOn) { ABM(0, ref d); barTopOn = true; }
    int sw = GetSystemMetrics(0);
    d.edge = 1; d.rc.l = 0; d.rc.r = sw; d.rc.t = 0; d.rc.b = px;
    ABM(2, ref d); d.rc.b = d.rc.t + px; ABM(3, ref d);
  }
  public static WR Work() { WR r = new WR(); SystemParametersInfo(0x30, 0, ref r, 0); return r; }
  public static void SetWork(WR r) { SystemParametersInfo(0x2F, 0, ref r, 2); }
  public static void Key(int vk) { keybd_event((byte)vk, 0, 0, UIntPtr.Zero); keybd_event((byte)vk, 0, 2, UIntPtr.Zero); }
  public static int GetState() { APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(d); return (int)SHAppBarMessage(4, ref d); }
  public static void SetState(int s) { APPBARDATA d = new APPBARDATA(); d.cbSize = Marshal.SizeOf(d); d.lParam = s; SHAppBarMessage(10, ref d); }
  public static void Accent(int state, int color) {
    foreach (string cls in new string[] { "Shell_TrayWnd", "Shell_SecondaryTrayWnd" }) {
      IntPtr h = FindWindowEx(IntPtr.Zero, IntPtr.Zero, cls, null);
      while (h != IntPtr.Zero) { // the taskbars of all screens
        ACCENT a = new ACCENT(); a.State = state; a.Flags = 2; a.Color = color;
        int sz = Marshal.SizeOf(a); IntPtr p = Marshal.AllocHGlobal(sz); Marshal.StructureToPtr(a, p, false);
        WCAD w = new WCAD(); w.Attr = 19; w.Data = p; w.Size = sz; SetWindowCompositionAttribute(h, ref w); Marshal.FreeHGlobal(p);
        h = FindWindowEx(IntPtr.Zero, h, cls, null);
      }
    }
  }
}
"@
$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
$orig = [TB]::GetState()
$origAl = 1; try { $origAl = (Get-ItemProperty $reg -Name TaskbarAl -ErrorAction Stop).TaskbarAl } catch {}
$lastHide = $null; $lastAl = $null; $lastGone = $false
[TB]::Aware()
$origWork = [TB]::Work(); $lastRes = 0; $lastTop = 0
function Restore { [TB]::Reserve(0); $script:lastRes = 0; [TB]::ReserveTop(0); $script:lastTop = 0; [TB]::Visible($true); [TB]::SetState($orig); [TB]::Accent(0, 0); try { Set-ItemProperty $reg -Name TaskbarAl -Value $origAl -Type DWord } catch {} }
[Console]::Out.WriteLine('ready'); [Console]::Out.Flush()
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $c = $line | ConvertFrom-Json
    if ($c.focus) { [TB]::Focus([IntPtr][int64]$c.focus); continue }
    if ($c.wctl) { [TB]::Ctl([IntPtr][int64]$c.wctl, [string]$c.act); continue }
    if ($c.key) { [TB]::Key([int]$c.key); continue }
    if ($c.restore) { Restore; $lastHide = $null; $lastAl = $null; $lastGone = $false; continue }
    $h = [bool]$c.autohide -or [bool]$c.gone   # a hidden Windows taskbar must also auto-hide, or Windows keeps its space free under our dock
    if ($h -ne $lastHide) { if ($h) { [TB]::SetState(1) } else { [TB]::SetState(2) }; $lastHide = $h }
    if ($c.align -ne 'keep' -and $c.align -ne $lastAl) {
      $v = 1; if ($c.align -eq 'left') { $v = 0 }
      Set-ItemProperty $reg -Name TaskbarAl -Value $v -Type DWord; $lastAl = $c.align
    }
    [TB]::Accent([int]$c.state, [int]$c.color)
    $g = [bool]$c.gone
    if ($g) { [TB]::Visible($false) } elseif ($lastGone) { [TB]::Visible($true) }
    $lastGone = $g
    $rs = 0; if (($g -or $h) -and $c.reserve) { $rs = [int]$c.reserve }
    if ($rs -ne $lastRes) { [TB]::Reserve($rs); $lastRes = $rs }  # the dock is an app bar of this height
    $tp = 0; if ($c.top) { $tp = [int]$c.top }
    if ($tp -ne $lastTop) { [TB]::ReserveTop($tp); $lastTop = $tp }  # the menu bar (macOS layout) is an app bar along the top
  } catch {}
}
Restore
