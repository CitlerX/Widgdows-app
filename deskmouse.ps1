# Makes buttons on desktop-attached widgets clickable.
# The widgets sit behind the desktop icons, so Windows gives their clicks to the icons. This script watches the mouse
# (low-level hook) and, when the left button goes down on the desktop exactly where a widget button is, takes that click
# and prints "click <x> <y>" (screen pixels). Widgdows then clicks the button itself.
# Reads lines from stdin:  r x,y,w,h;x,y,w,h;...   (the button areas in screen pixels; empty = none)
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'deskmouse' @() @"
using System; using System.Text; using System.Threading; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class DM {
  [StructLayout(LayoutKind.Sequential)] struct PT { public int x, y; }
  [StructLayout(LayoutKind.Sequential)] struct MS { public PT pt; public uint data, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr h; public uint m; public IntPtr w, l; public uint t; public PT p; }
  delegate IntPtr Proc(int code, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Proc p, IntPtr mod, uint tid);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int c, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string n);
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(PT p);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint f);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  static IntPtr hook; static Proc keep; static bool eat; static int[] rects = new int[0]; static readonly object lk = new object();
  static bool Desktop(PT p) {
    IntPtr root = GetAncestor(WindowFromPoint(p), 2); var sb = new StringBuilder(64); GetClassName(root, sb, 64);
    string c = sb.ToString(); return c == "Progman" || c == "WorkerW";
  }
  static bool Inside(int x, int y) { lock (lk) { for (int i = 0; i + 3 < rects.Length; i += 4) if (x >= rects[i] && y >= rects[i + 1] && x < rects[i] + rects[i + 2] && y < rects[i + 1] + rects[i + 3]) return true; } return false; }
  static IntPtr Cb(int code, IntPtr w, IntPtr l) {
    if (code >= 0) {
      int m = w.ToInt32(); var s = (MS)Marshal.PtrToStructure(l, typeof(MS));
      if ((s.flags & 1) == 0) { // not injected
        if (m == 0x201 && Inside(s.pt.x, s.pt.y) && Desktop(s.pt)) { eat = true; Console.WriteLine("click " + s.pt.x + " " + s.pt.y); Console.Out.Flush(); return (IntPtr)1; }
        if (m == 0x202 && eat) { eat = false; return (IntPtr)1; }
        if (m == 0x203 && Inside(s.pt.x, s.pt.y) && Desktop(s.pt)) return (IntPtr)1; // double-click: do not open a desktop icon behind a button
      }
    }
    return CallNextHookEx(hook, code, w, l);
  }
  public static void Set(string line) {
    var parts = line.Split(new[] { ';' }, StringSplitOptions.RemoveEmptyEntries); var r = new List<int>();
    foreach (var p in parts) { var n = p.Split(','); if (n.Length != 4) continue; int a, b, c, d;
      if (int.TryParse(n[0], out a) && int.TryParse(n[1], out b) && int.TryParse(n[2], out c) && int.TryParse(n[3], out d)) { r.Add(a); r.Add(b); r.Add(c); r.Add(d); } }
    lock (lk) rects = r.ToArray();
  }
  public static void Run() {
    try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { }
    var t = new Thread(() => { string line; while ((line = Console.In.ReadLine()) != null) { if (line.StartsWith("r")) Set(line.Substring(1).Trim()); } Environment.Exit(0); }); t.IsBackground = true; t.Start();
    keep = Cb; hook = SetWindowsHookEx(14, keep, GetModuleHandle(null), 0);
    MSG msg; while (GetMessage(out msg, IntPtr.Zero, 0, 0) > 0) { }
  }
}
"@
[DM]::Run()
