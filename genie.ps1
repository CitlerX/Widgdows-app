# macOS-style minimize for every window: when any app is minimized, a live picture of it (a DWM thumbnail)
# is squeezed down into the dock like the macOS "genie" effect. Windows' own minimize/maximize animation is turned
# off while this runs (only for this Windows session) and switched back when Widgdows closes.
# Argument: Widgdows' process id (its own windows animate themselves and are skipped).
param([int]$own = 0)
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'genie' @('System.Windows.Forms', 'System.Drawing') @"
using System; using System.Collections.Generic; using System.Drawing; using System.Windows.Forms; using System.Runtime.InteropServices; using System.Threading;
public class Genie : Form {
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential)] struct TP { public int flags; public RECT dst; public RECT src; public byte op; public bool vis; public bool clientOnly; }
  [StructLayout(LayoutKind.Sequential)] struct AI { public int size; public int minAnimate; }
  delegate void WEP(IntPtr hook, uint ev, IntPtr hwnd, int obj, int child, uint th, uint time);
  [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint a, uint b, IntPtr m, WEP p, uint pid, uint tid, uint f);
  [DllImport("dwmapi.dll")] static extern int DwmRegisterThumbnail(IntPtr dst, IntPtr src, out IntPtr th);
  [DllImport("dwmapi.dll")] static extern int DwmUnregisterThumbnail(IntPtr th);
  [DllImport("dwmapi.dll")] static extern int DwmUpdateThumbnailProperties(IntPtr th, ref TP p);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RECT r, int s);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint u, ref AI p, uint f);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  static WEP keep; static uint ownPid; static AI orig; static bool changed;
  readonly Dictionary<IntPtr, RECT> last = new Dictionary<IntPtr, RECT>();
  IntPtr thumb = IntPtr.Zero; System.Windows.Forms.Timer tm; DateTime t0; RECT from, to; const int MS = 380;
  public Genie(uint own) {
    ownPid = own; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; StartPosition = FormStartPosition.Manual;
    BackColor = Color.Magenta; TransparencyKey = Color.Magenta; Bounds = SystemInformation.VirtualScreen; Opacity = 1;
    tm = new System.Windows.Forms.Timer { Interval = 10 }; tm.Tick += (s, e) => Step();
    keep = OnEvent;
    SetWinEventHook(0x0016, 0x0016, IntPtr.Zero, keep, 0, 0, 2);   // minimize start
    SetWinEventHook(0x800B, 0x800B, IntPtr.Zero, keep, 0, 0, 2);   // location change (remember where windows are)
    SetWinEventHook(0x0003, 0x0003, IntPtr.Zero, keep, 0, 0, 2);   // foreground
    orig.size = Marshal.SizeOf(typeof(AI)); SystemParametersInfo(0x0048, (uint)orig.size, ref orig, 0);
    if (orig.minAnimate != 0) { var off = new AI { size = orig.size, minAnimate = 0 }; SystemParametersInfo(0x0049, (uint)off.size, ref off, 2); changed = true; }
    var th = new Thread(() => { while (Console.In.ReadLine() != null) { } Restore(); Environment.Exit(0); }) { IsBackground = true }; th.Start();
    Application.ApplicationExit += (s, e) => Restore();
  }
  public static void Restore() { if (changed) { var o = orig; SystemParametersInfo(0x0049, (uint)o.size, ref o, 2); changed = false; } }
  protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x80 | 0x20 | 0x80000 | 0x08000000; return p; } } // toolwindow, transparent, layered, noactivate
  protected override bool ShowWithoutActivation { get { return true; } }
  bool AppWindow(IntPtr h) {
    if (h == IntPtr.Zero || GetAncestor(h, 2) != h) return false; uint pid; GetWindowThreadProcessId(h, out pid); if (pid == ownPid) return false;
    int st = GetWindowLong(h, -16), ex = GetWindowLong(h, -20); return (st & 0x00C00000) == 0x00C00000 && (ex & 0x80) == 0;
  }
  void Remember(IntPtr h) { if (!AppWindow(h) || IsIconic(h) || !IsWindowVisible(h)) return; RECT r; if (DwmGetWindowAttribute(h, 9, out r, 16) == 0 && r.L > -20000 && r.R - r.L > 50) last[h] = r; }
  void OnEvent(IntPtr hook, uint ev, IntPtr h, int obj, int child, uint th, uint time) {
    if (obj != 0 || child != 0) return;
    if (ev != 0x0016) { Remember(h); return; }
    RECT r; if (!AppWindow(h) || !last.TryGetValue(h, out r)) return;
    Play(h, r);
  }
  void Play(IntPtr src, RECT r) {
    Stop(); var vs = SystemInformation.VirtualScreen; var sc = Screen.FromRectangle(Rectangle.FromLTRB(r.L, r.T, r.R, r.B)).Bounds;
    from = new RECT { L = r.L - vs.X, T = r.T - vs.Y, R = r.R - vs.X, B = r.B - vs.Y };
    int cx = sc.X + sc.Width / 2 - vs.X, by = sc.Bottom - vs.Y - 6; to = new RECT { L = cx - 24, T = by - 30, R = cx + 24, B = by };
    if (!Visible) Show(); if (DwmRegisterThumbnail(Handle, src, out thumb) != 0) { thumb = IntPtr.Zero; Hide(); return; }
    t0 = DateTime.Now; Step(); tm.Start();
  }
  void Step() {
    if (thumb == IntPtr.Zero) return; double k = Math.Min(1, (DateTime.Now - t0).TotalMilliseconds / MS);
    double ex = Math.Pow(k, 0.55), ey = k * k * (3 - 2 * k), ew = Math.Pow(k, 0.7); // the sides pull in before the window drops: a simple "genie"
    int cxF = (from.L + from.R) / 2, cxT = (to.L + to.R) / 2, w = (int)((from.R - from.L) * (1 - ew) + (to.R - to.L) * ew), cx = (int)(cxF + (cxT - cxF) * ex);
    int top = (int)(from.T + (to.T - from.T) * ey), bot = (int)(from.B + (to.B - from.B) * Math.Pow(k, 0.8));
    var p = new TP { flags = 0x1 | 0x4 | 0x8 | 0x10, dst = new RECT { L = cx - w / 2, T = top, R = cx + w / 2, B = Math.Max(top + 4, bot) }, op = (byte)(255 * (1 - 0.6 * k * k)), vis = true, clientOnly = false };
    DwmUpdateThumbnailProperties(thumb, ref p);
    if (k >= 1) Stop();
  }
  void Stop() { tm.Stop(); if (thumb != IntPtr.Zero) { DwmUnregisterThumbnail(thumb); thumb = IntPtr.Zero; } if (Visible) Hide(); }
  public static void Run(int own) {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { }
    Application.EnableVisualStyles(); var g = new Genie((uint)own);
    try { Application.Run(g); } finally { Restore(); }
  }
  protected override void SetVisibleCore(bool v) { base.SetVisibleCore(IsHandleCreated ? v : false); if (!IsHandleCreated) CreateHandle(); }
}
"@
[Genie]::Run($own)
