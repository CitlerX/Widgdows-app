# Writes a JSON list of open program windows every 2 seconds (for the dock's "running apps")
param([int]$SelfPid = 0)
Add-Type -Name WV -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);'

$log = Join-Path $env:APPDATA 'Widgdows\debug.log'
try { New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null } catch {}
function Log($m) { try { Add-Content -Path $log -Value ((Get-Date -Format 'HH:mm:ss') + ' ' + $m) } catch {} }
Log 'windows.ps1 started (fullscreen test)'
try {
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @"
using System; using System.Text; using System.Runtime.InteropServices;
namespace W2 {
  public struct RC { public int L, T, R, B; }
  public static class FS {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RC r);
    [DllImport("user32.dll")] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    // "fs ..." when the foreground window covers its whole screen; the rest is detail for the log
    public static string Check() {
      IntPtr h = GetForegroundWindow(); if (h == IntPtr.Zero) return "none";
      var sb = new StringBuilder(64); GetClassName(h, sb, 64); string c = sb.ToString();
      RC r; GetWindowRect(h, out r);
      var b = System.Windows.Forms.Screen.FromHandle(h).Bounds;
      string info = "class=" + c + " window=" + r.L + "," + r.T + "," + r.R + "," + r.B + " screen=" + b.Left + "," + b.Top + "," + b.Right + "," + b.Bottom;
      if (c == "WorkerW" || c == "Progman" || c == "Shell_TrayWnd") return "shell " + info;
      bool full = r.L <= b.Left && r.T <= b.Top && r.R >= b.Right && r.B >= b.Bottom;
      return (full ? "fs " : "window ") + info;
    }
  }
}
"@
} catch { Log ('Add-Type failed: ' + $_) }
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$skip = 'TextInputHost', 'ShellExperienceHost', 'SearchHost', 'StartMenuExperienceHost', 'LockApp'
$lastInfo = ''
while ($true) {
  try {
    $list = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -and $_.Id -ne $SelfPid -and $skip -notcontains $_.ProcessName } | ForEach-Object {
      $p = ''; try { $p = $_.Path } catch {}
      [pscustomobject]@{ hwnd = [int64]$_.MainWindowHandle; name = $_.ProcessName; title = $_.MainWindowTitle; path = $p; vis = ([bool][W.WV]::IsWindowVisible($_.MainWindowHandle)) -and -not [W.WV]::IsIconic($_.MainWindowHandle) }
    })
    $fs = $false; $info = ''
    try { $info = [W2.FS]::Check(); $fs = $info.StartsWith('fs ') } catch { $info = 'check failed: ' + $_ }
    if ($info -ne $lastInfo) { Log ('foreground: ' + $info + ' => fullscreen=' + $fs); $lastInfo = $info }
    $list += [pscustomobject]@{ hwnd = 0; name = '__fs__'; title = ''; path = ''; vis = $false; fs = $fs }
    ConvertTo-Json -InputObject $list -Compress
  } catch { '[]' }
  [Console]::Out.Flush()
  Start-Sleep -Seconds 2
}
