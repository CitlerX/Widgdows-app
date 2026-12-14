# Attaches the widget windows to the desktop (like a wallpaper), so they stay under every app and survive Win+D.
# Reads one command per line from stdin:  attach|detach <hwnd> <x> <y> <w> <h>   (x/y/w/h = screen pixels)
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'desk' @() @"
using System; using System.Runtime.InteropServices;
public static class DK {
  public delegate bool EP(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X, Y; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint t, out IntPtr r);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr l);
  [DllImport("user32.dll")] static extern IntPtr SetParent(IntPtr c, IntPtr p);
  [DllImport("user32.dll")] static extern IntPtr GetParent(IntPtr c);
  [DllImport("user32.dll")] static extern bool ScreenToClient(IntPtr h, ref PT p);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
  public static IntPtr Host() {
    IntPtr prog = FindWindow("Progman", null); IntPtr r;
    SendMessageTimeout(prog, 0x052C, new IntPtr(0xD), new IntPtr(1), 0, 1000, out r);
    IntPtr ww = IntPtr.Zero;
    EnumWindows((h, l) => { if (FindWindowEx(h, IntPtr.Zero, "SHELLDLL_DefView", null) != IntPtr.Zero) ww = FindWindowEx(IntPtr.Zero, h, "WorkerW", null); return true; }, IntPtr.Zero);
    if (ww == IntPtr.Zero) ww = FindWindowEx(prog, IntPtr.Zero, "WorkerW", null); // Windows 11 24H2: WorkerW is a child of Progman
    return ww != IntPtr.Zero ? ww : prog;
  }
  public static string Attach(long hwnd, int x, int y, int w, int h) {
    IntPtr me = new IntPtr(hwnd), host = Host(); if (host == IntPtr.Zero) return "nohost";
    if (GetParent(me) != host) SetParent(me, host);
    PT p; p.X = x; p.Y = y; ScreenToClient(host, ref p);
    SetWindowPos(me, IntPtr.Zero, p.X, p.Y, w, h, 0x0004 | 0x0010 | 0x0040); // NOZORDER | NOACTIVATE | SHOWWINDOW
    return "ok";
  }
  public static string Detach(long hwnd, int x, int y, int w, int h) {
    IntPtr me = new IntPtr(hwnd); SetParent(me, IntPtr.Zero);
    SetWindowPos(me, IntPtr.Zero, x, y, w, h, 0x0004 | 0x0010 | 0x0040); return "ok";
  }
}
"@
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
while (($line = [Console]::In.ReadLine()) -ne $null) {
  try {
    $a = $line.Trim() -split ' '
    if ($a.Count -ge 6) {
      if ($a[0] -eq 'attach') { [DK]::Attach([int64]$a[1], [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5]) | Out-Null }
      elseif ($a[0] -eq 'detach') { [DK]::Detach([int64]$a[1], [int]$a[2], [int]$a[3], [int]$a[4], [int]$a[5]) | Out-Null }
    }
  } catch {}
}
