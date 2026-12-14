# Small system settings for the Widgdows Settings window (no admin rights needed).
#   sys.ps1 get                      -> one JSON line with radios, mouse, keyboard and animation settings
#   sys.ps1 set <key> <value>        -> changes one setting, then prints the same JSON
# keys: wifi|bluetooth|night On/Off, mspeed 1-20, mswap 0/1, wheel 1-20, kdelay 0-3, krate 0-31, anim 0/1
param([string]$cmd = 'get', [string]$key = '', [string]$val = '')
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'sys' @() @"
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

# Night light: Windows keeps its state in a small binary value; byte 18 is 0x15 when it is on and 0x13 when it is off
$nlPath = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\CloudStore\Store\DefaultAccount\Current\default$windows.data.bluelightreduction.bluelightreductionstate\windows.data.bluelightreduction.bluelightreductionstate'
function NightGet { try { $d = (Get-ItemProperty -Path $nlPath -Name Data -ErrorAction Stop).Data; if ($d.Length -gt 18) { if ($d[18] -eq 0x15) { 'On' } else { 'Off' } } else { '' } } catch { '' } }
function NightSet($on) {
  $d = (Get-ItemProperty -Path $nlPath -Name Data -ErrorAction Stop).Data; $isOn = $d[18] -eq 0x15
  if ($on -eq $isOn) { return }
  if ($on) { $n = New-Object byte[] ($d.Length + 2); [Array]::Copy($d, 0, $n, 0, 22); $n[18] = 0x15; $n[22] = $d[22]; $n[23] = 0x10; $n[24] = 0x00; [Array]::Copy($d, 23, $n, 25, $d.Length - 23) }
  else { $n = New-Object byte[] ($d.Length - 2); [Array]::Copy($d, 0, $n, 0, 22); $n[18] = 0x13; $n[22] = $d[22]; [Array]::Copy($d, 25, $n, 23, $d.Length - 25) }
  for ($i = 10; $i -lt 15; $i++) { if ($n[$i] -ne 0xff) { $n[$i]++; break } }   # newer timestamp, so Windows notices the change
  Set-ItemProperty -Path $nlPath -Name Data -Value ([byte[]]$n)
}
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
      'night' { NightSet ($val -eq 'On') }
    }
  } catch {}
}
$wifi = Radio 'WiFi'; $bt = Radio 'Bluetooth'
$res = @{
  wifi = if ($wifi) { [string]$wifi.State } else { '' }
  bluetooth = if ($bt) { [string]$bt.State } else { '' }
  mspeed = [SP]::Get(0x70); mswap = [SP]::Swapped(); wheel = [SP]::Get(0x68)
  night = NightGet
  kdelay = [SP]::Get(0x16); krate = [SP]::Get(0x0A); anim = [SP]::Get(0x1042)
}
[Console]::Out.WriteLine(($res | ConvertTo-Json -Compress)) # written directly: PowerShell would wrap long lines
