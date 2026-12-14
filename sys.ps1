# Small system settings for the Widgdows Settings window (no admin rights needed).
#   sys.ps1 get                      -> one JSON line with radios, mouse, keyboard and animation settings
#   sys.ps1 set <key> <value>        -> changes one setting, then prints the same JSON
# keys: wifi|bluetooth On/Off, mspeed 1-20, mswap 0/1, wheel 1-20, kdelay 0-3, krate 0-31, anim 0/1
param([string]$cmd = 'get', [string]$key = '', [string]$val = '')
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class SP {
  [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint u, ref int p, uint f);
  [DllImport("user32.dll", EntryPoint = "SystemParametersInfo")] static extern bool SystemParametersInfoP(uint a, uint u, IntPtr p, uint f);
  [DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
  public static int Get(uint a) { int v = 0; SystemParametersInfo(a, 0, ref v, 0); return v; }
  public static void SetP(uint a, int v) { SystemParametersInfoP(a, 0, new IntPtr(v), 3); }
  public static void SetU(uint a, int v) { SystemParametersInfoP(a, (uint)v, IntPtr.Zero, 3); }
  public static int Swapped() { return GetSystemMetrics(23); }
}
"@
$radios = $null
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $asT = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  function Await($op, $type) { $t = $asT.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
  [Windows.Devices.Radios.Radio, Windows.System.Devices, ContentType = WindowsRuntime] | Out-Null
  [Windows.Devices.Radios.RadioAccessStatus, Windows.System.Devices, ContentType = WindowsRuntime] | Out-Null
  Await ([Windows.Devices.Radios.Radio]::RequestAccessAsync()) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null
  $radios = Await ([Windows.Devices.Radios.Radio]::GetRadiosAsync()) ([System.Collections.Generic.IReadOnlyList[Windows.Devices.Radios.Radio]])
} catch {}
function Radio($kind) { if ($radios) { $radios | Where-Object { $_.Kind -eq $kind } | Select-Object -First 1 } }
if ($cmd -eq 'set') {
  try {
    switch ($key) {
      'wifi' { $r = Radio 'WiFi'; if ($r) { Await ($r.SetStateAsync($val)) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null } }
      'bluetooth' { $r = Radio 'Bluetooth'; if ($r) { Await ($r.SetStateAsync($val)) ([Windows.Devices.Radios.RadioAccessStatus]) | Out-Null } }
      'mspeed' { [SP]::SetP(0x71, [math]::Max(1, [math]::Min(20, [int]$val))) }
      'mswap' { [SP]::SetU(0x21, [int]$val) }
      'wheel' { [SP]::SetU(0x69, [math]::Max(1, [math]::Min(20, [int]$val))) }
      'kdelay' { [SP]::SetU(0x17, [math]::Max(0, [math]::Min(3, [int]$val))) }
      'krate' { [SP]::SetU(0x0B, [math]::Max(0, [math]::Min(31, [int]$val))) }
      'anim' { [SP]::SetP(0x1043, [int]$val) }
    }
  } catch {}
}
$wifi = Radio 'WiFi'; $bt = Radio 'Bluetooth'
@{
  wifi = if ($wifi) { [string]$wifi.State } else { '' }
  bluetooth = if ($bt) { [string]$bt.State } else { '' }
  mspeed = [SP]::Get(0x70); mswap = [SP]::Swapped(); wheel = [SP]::Get(0x68)
  kdelay = [SP]::Get(0x16); krate = [SP]::Get(0x0A); anim = [SP]::Get(0x1042)
} | ConvertTo-Json -Compress
