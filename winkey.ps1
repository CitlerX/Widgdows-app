# Listens for the Windows key pressed ON ITS OWN and writes the line "win" to Widgdows.
# Other combinations (Win+E, Win+D etc.) work as usual. No other keys are logged.
# When Widgdows closes, the script stops by itself.
# The config file (argument) says what to do: "start" = Windows key alone opens the Widgdows Start menu,
# "wini" = Win+I opens the Widgdows Settings window instead of the Windows Settings app,
# "space" = Win+Space opens Search, "up" = Win+Up opens Overview, "tab" = Win+Tab is the app switcher (hold Win, Tab moves on, let go picks).
param([string]$cfg = '')
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'winkey' @() @"
using System; using System.IO; using System.Runtime.InteropServices; using System.Diagnostics; using System.Threading;
public class WK {
  delegate IntPtr Proc(int n, IntPtr w, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct KB { public uint vk, scan, flags, time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam, lParam; public uint time; public int x, y; }
  [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int id, Proc p, IntPtr mod, uint tid);
  [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int n, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern int GetMessage(out MSG m, IntPtr h, uint a, uint b);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("kernel32.dll")] static extern IntPtr GetModuleHandle(string name);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  static System.Collections.Generic.HashSet<uint> eatUp = new System.Collections.Generic.HashSet<uint>();
  static bool tabbing;
  static void Say(string s) { Console.WriteLine(s); Console.Out.Flush(); }
  static void Mask() { keybd_event(0xE8, 0, 0, UIntPtr.Zero); keybd_event(0xE8, 0, 2, UIntPtr.Zero); } // an unused key, so letting go of Win doesn't open the Windows Start menu
  static IntPtr hook; static bool down, combo, eatI; static Proc keep; static string cfg = "";
  static bool Has(string k) { try { return File.Exists(cfg) && File.ReadAllText(cfg).Contains(k); } catch { return false; } }
  static IntPtr Cb(int n, IntPtr w, IntPtr l) {
    if (n >= 0) {
      KB k = (KB)Marshal.PtrToStructure(l, typeof(KB)); int msg = (int)w;
      if ((k.flags & 0x10) == 0) {
        bool isWin = k.vk == 0x5B || k.vk == 0x5C, dn = msg == 0x100 || msg == 0x104, up = msg == 0x101 || msg == 0x105;
        if (k.vk == 0x49 && up && eatI) { eatI = false; return (IntPtr)1; }
        if (up && eatUp.Remove(k.vk)) return (IntPtr)1;
        if (isWin && dn) { if (!down) { down = true; combo = false; } }
        else if (isWin && up) {
          if (tabbing) { tabbing = false; Say("tabup"); }
          if (down && !combo && Has("start")) { keybd_event(0xE8, 0, 0, UIntPtr.Zero); keybd_event(0xE8, 0, 2, UIntPtr.Zero); Console.WriteLine("win"); Console.Out.Flush(); }
          down = false;
        }
        else if (dn && down) {
          combo = true;
          if (k.vk == 0x4C) { down = tabbing = false; return CallNextHookEx(hook, n, w, l); } // Win+L: Windows locks, and letting go of Win happens where this script can't see it
          string say = k.vk == 0x20 && Has("space") ? "search" : k.vk == 0x26 && Has("up") ? "overview" : k.vk == 0x09 && Has("tab") ? ((GetAsyncKeyState(0x10) & 0x8000) != 0 ? "stab" : "tab") : null;
          if (say != null) { Mask(); eatUp.Add(k.vk); if (k.vk == 0x09) tabbing = true; Say(say); return (IntPtr)1; }
          if (k.vk == 0x49 && Has("wini")) { keybd_event(0xE8, 0, 0, UIntPtr.Zero); keybd_event(0xE8, 0, 2, UIntPtr.Zero); eatI = true; Console.WriteLine("wini"); Console.Out.Flush(); return (IntPtr)1; }
        }
      }
    }
    return CallNextHookEx(hook, n, w, l);
  }
  public static void Run(string c) {
    cfg = c ?? "";
    new Thread(() => { Console.In.ReadToEnd(); Environment.Exit(0); }) { IsBackground = true }.Start();
    keep = Cb;
    hook = SetWindowsHookEx(13, keep, GetModuleHandle(Process.GetCurrentProcess().MainModule.ModuleName), 0);
    Console.WriteLine("ready"); Console.Out.Flush();
    MSG m; while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0) { }
  }
}
"@
[WK]::Run($cfg)
