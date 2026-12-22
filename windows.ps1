# Writes a JSON list of open program windows every 2 seconds (for the dock's "running apps")
param([int]$SelfPid = 0)
Add-Type -Name WV -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);'

$log = Join-Path $env:APPDATA 'Widgdows\debug.log'
try { New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null } catch {}
function Log($m) { try { Add-Content -Path $log -Value ((Get-Date -Format 'HH:mm:ss') + ' ' + $m) } catch {} }
Log 'windows.ps1 started (fullscreen test)'
try {
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'windows' @() @"
using System; using System.Text; using System.Runtime.InteropServices;
namespace W2 {
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L, T, R, B; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct MI { public int cbSize; public RC rcMonitor; public RC rcWork; public uint dwFlags; }
  public delegate bool EP(IntPtr h, IntPtr l);
  public static class FS {
    [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out RC r, int sz);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int sz);
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
    // Visible program windows from the top of the z-order down: "hwnd,l,t,r,b,zoomed" (used to draw the red/yellow/green buttons)
    public static string Zlist(int selfPid) {
      var o = new StringBuilder();
      EnumWindows((h, l) => {
        if (!IsWindowVisible(h) || IsIconic(h)) return true;
        if ((GetWindowLong(h, -20) & 0x80) != 0) return true;
        var t = new StringBuilder(8); if (GetWindowText(h, t, 8) == 0) return true;
        int cloaked; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
        uint pid; GetWindowThreadProcessId(h, out pid); bool own = false;
        if ((int)pid == selfPid) { var ot = new StringBuilder(32); GetWindowText(h, ot, 32); if (!ot.ToString().StartsWith("Widgdows Editor")) return true; own = true; } // only the editor window is listed: it hides other windows' buttons behind it
        if (!own && (GetWindowLong(h, -16) & 0xC00000) != 0xC00000) return true;
        var c = new StringBuilder(64); GetClassName(h, c, 64); string cn = c.ToString();
        if (cn == "Progman" || cn == "WorkerW" || cn == "Shell_TrayWnd" || cn == "Shell_SecondaryTrayWnd" || cn.StartsWith("Windows.UI.") || cn.Contains("XamlExplorerHost") || cn.Contains("XamlIsland")) return true;
        RC r; if (DwmGetWindowAttribute(h, 9, out r, 16) != 0) GetWindowRect(h, out r);
        if (r.R - r.L < 200 || r.B - r.T < 100) return true;
        o.Append(h.ToInt64()).Append(',').Append(r.L).Append(',').Append(r.T).Append(',').Append(r.R).Append(',').Append(r.B).Append(',').Append(IsZoomed(h) ? 1 : 0).Append(',').Append(own ? 1 : 0).Append('\n'); return true;
      }, IntPtr.Zero);
      return o.ToString();
    }
    // File Explorer windows belong to explorer.exe, which has no main window, so they are found by window class
    public static string Explorer() {
      var o = new StringBuilder();
      EnumWindows((h, l) => {
        if (!IsWindowVisible(h)) return true;
        var c = new StringBuilder(64); GetClassName(h, c, 64); if (c.ToString() != "CabinetWClass") return true;
        var t = new StringBuilder(260); GetWindowText(h, t, 260);
        o.Append(h.ToInt64()).Append('\t').Append(t).Append('\n'); return true;
      }, IntPtr.Zero);
      return o.ToString();
    }
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RC r);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint flags);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr m, ref MI mi);
    // "fs ..." when the foreground window covers its whole monitor; the rest is detail for the log
    public static long Fg() { return GetForegroundWindow().ToInt64(); }
    public static string Check() {
      IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return "none";
      var sb = new StringBuilder(64); GetClassName(h, sb, 64); string c = sb.ToString();
      RC r; GetWindowRect(h, out r); uint pid; GetWindowThreadProcessId(h, out pid);
      MI mi = new MI(); mi.cbSize = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(MonitorFromWindow(h, 2), ref mi);
      RC b = mi.rcMonitor;
      string info = "class=" + c + " window=" + r.L + "," + r.T + "," + r.R + "," + r.B + " screen=" + b.L + "," + b.T + "," + b.R + "," + b.B + " pid=" + pid;
      if (c == "WorkerW" || c == "Progman" || c == "Shell_TrayWnd") return "shell " + info;
      bool full = r.L <= b.L && r.T <= b.T && r.R >= b.R && r.B >= b.B && !IsZoomed(h); // a maximised window also covers the screen (its invisible frame sticks out), but it is not fullscreen
      return (full ? "fs " : "window ") + info;
    }
  }
}
"@
} catch { Log ('Add-Type failed: ' + $_.Exception.Message) }
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$skip = 'TextInputHost', 'ShellExperienceHost', 'SearchHost', 'StartMenuExperienceHost', 'LockApp'
$lastInfo = ''
while ($true) {
  try {
    $list = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -and $_.Id -ne $SelfPid -and $skip -notcontains $_.ProcessName } | ForEach-Object {
      $p = ''; try { $p = $_.Path } catch {}
      [pscustomobject]@{ hwnd = [int64]$_.MainWindowHandle; name = $_.ProcessName; title = $_.MainWindowTitle; path = $p; vis = ([bool][W.WV]::IsWindowVisible($_.MainWindowHandle)) }
    })
    $list = @($list | Where-Object { $_.name -ne 'explorer' })
    try { foreach ($ln in ([W2.FS]::Explorer() -split "`n")) { if ($ln -match '^(\d+)\t(.*)$') { $list += [pscustomobject]@{ hwnd = [int64]$Matches[1]; name = 'explorer'; title = $Matches[2]; path = (Join-Path $env:windir 'explorer.exe'); vis = $true } } } } catch { Log ('explorer list failed: ' + $_) }
    $fs = $false; $info = ''
    try { $info = [W2.FS]::Check(); $fs = $info.StartsWith('fs ') -and -not ($SelfPid -gt 0 -and $info -match ('pid=' + $SelfPid + '$')) } catch { $info = 'check failed: ' + $_ } # Widgdows' own full-screen overlays (Overview, Apps) are not a full-screen app
    if ($info -ne $lastInfo) { Log ('foreground: ' + $info + ' => fullscreen=' + $fs); $lastInfo = $info }
    $desk = ($info.StartsWith('shell ') -or $info -eq 'none' -or ($SelfPid -gt 0 -and $info -match ('pid=' + $SelfPid + '$')))
    $z = @(); try { foreach ($ln in ([W2.FS]::Zlist($SelfPid) -split "`n")) { $p = $ln.Trim().Split(','); if ($p.Count -ge 6) { $z += [pscustomobject]@{ h = [int64]$p[0]; l = [int]$p[1]; t = [int]$p[2]; r = [int]$p[3]; b = [int]$p[4]; m = ($p[5] -eq '1'); o = ($p.Count -ge 7 -and $p[6] -eq '1') } } } } catch { Log ('zlist failed: ' + $_) }
    $list += [pscustomobject]@{ hwnd = 0; name = '__z__'; title = ''; path = ''; vis = $false; z = $z }
    $fgw = 0; try { $fgw = [W2.FS]::Fg() } catch {}
    $list += [pscustomobject]@{ hwnd = 0; name = '__fs__'; title = ''; path = ''; vis = $false; fs = $fs; desk = $desk; fg = $fgw }
    # background apps with no window on screen (Wallpaper Engine, tray programs): listed in the ▲ list
    $seen = @{}; foreach ($x in $list) { if (-not $x.vis) { $seen[$x.name] = 1 } }
    $skipBg = @('Widgdows', 'powershell', 'pwsh', 'conhost', 'WmiPrvSE', 'RuntimeBroker', 'dllhost', 'svchost')
    $bg = @()
    foreach ($pr in (Get-Process)) {
      if ($pr.Id -eq $SelfPid -or $seen.ContainsKey($pr.ProcessName) -or $skipBg -contains $pr.ProcessName -or $skip -contains $pr.ProcessName) { continue }
      $bp = ''; try { $bp = $pr.Path } catch {}
      if (-not $bp -or $bp -notmatch 'Program Files|AppData|Users\\') { continue }
      $bg += [pscustomobject]@{ hwnd = 0; name = $pr.ProcessName; title = ''; path = $bp; vis = $false; bg = $true }
      $seen[$pr.ProcessName] = 1
      if ($bg.Count -ge 40) { break }
    }
    $list += $bg
    ConvertTo-Json -InputObject $list -Compress -Depth 4
  } catch { '[]' }
  [Console]::Out.Flush()
  Start-Sleep -Seconds 2
}
