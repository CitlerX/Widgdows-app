# Writes a JSON list of open program windows every 2 seconds (for the dock's "running apps")
param([int]$SelfPid = 0)
Add-Type -Name WV -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);'

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$skip = 'TextInputHost', 'ShellExperienceHost', 'SearchHost', 'StartMenuExperienceHost', 'LockApp'
while ($true) {
  try {
    $list = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -and $_.Id -ne $SelfPid -and $skip -notcontains $_.ProcessName } | ForEach-Object {
      $p = ''; try { $p = $_.Path } catch {}
      [pscustomobject]@{ hwnd = [int64]$_.MainWindowHandle; name = $_.ProcessName; title = $_.MainWindowTitle; path = $p; vis = ([bool][W.WV]::IsWindowVisible($_.MainWindowHandle)) -and -not [W.WV]::IsIconic($_.MainWindowHandle) }
    })
    ConvertTo-Json -InputObject $list -Compress
  } catch { '[]' }
  [Console]::Out.Flush()
  Start-Sleep -Seconds 2
}
