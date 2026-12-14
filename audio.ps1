# Sound and screen brightness for the dock's Quick Settings (and the volume read-out).
# Writes JSON lines:  {"t":"vol",v,m,iv,im}  when the speaker/microphone level changes
#                     {"t":"dev",out:[...],in:[...]}  after "list"
#                     {"t":"br",v,n}  after "getbright" (n = number of screens that can be dimmed)
# Reads commands, one per line:  list | vol out|in <0-100> | mute out|in 0|1 | def <device id> | bright <0-100> | getbright
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
try {
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'audio' @() @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)] public struct PKEY { public Guid g; public int pid; }
[StructLayout(LayoutKind.Sequential)] public struct PV { public ushort vt; public ushort r1, r2, r3; public IntPtr p; public IntPtr p2; }
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  [PreserveSig] int EnumAudioEndpoints(int dataFlow, int stateMask, out IMMDeviceCollection devs);
  [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice dev);
  [PreserveSig] int GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IMMDevice dev);
}
[Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceCollection { [PreserveSig] int GetCount(out uint n); [PreserveSig] int Item(uint i, out IMMDevice dev); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  [PreserveSig] int Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o);
  [PreserveSig] int OpenPropertyStore(int access, out IPropertyStore ps);
  [PreserveSig] int GetId([MarshalAs(UnmanagedType.LPWStr)] out string id);
}
[Guid("886d8eeb-8cf2-4446-8d02-cdba1dbdcf99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPropertyStore { [PreserveSig] int GetCount(out uint n); [PreserveSig] int GetAt(uint i, out PKEY k); [PreserveSig] int GetValue(ref PKEY k, out PV v); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr p); int UnregisterControlChangeNotify(IntPtr p); int GetChannelCount(out uint n);
  int SetMasterVolumeLevel(float db, ref Guid ctx);
  [PreserveSig] int SetMasterVolumeLevelScalar(float level, ref Guid ctx);
  int GetMasterVolumeLevel(out float db);
  [PreserveSig] int GetMasterVolumeLevelScalar(out float level);
  int SetChannelVolumeLevel(uint ch, float db, ref Guid ctx); int SetChannelVolumeLevelScalar(uint ch, float l, ref Guid ctx);
  int GetChannelVolumeLevel(uint ch, out float db); int GetChannelVolumeLevelScalar(uint ch, out float l);
  [PreserveSig] int SetMute([MarshalAs(UnmanagedType.Bool)] bool mute, ref Guid ctx);
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool mute);
}
[Guid("F8679F50-850A-41CF-9C72-430F290290C8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IPolicyConfig {
  int a1(); int a2(); int a3(); int a4(); int a5(); int a6(); int a7(); int a8(); int a9(); int a10();
  [PreserveSig] int SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)] string id, int role);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCo { }
[ComImport, Guid("870af99c-171d-4f9e-af0d-e63df40c2bc9")] class PolicyConfigCo { }
public class Dev { public string id; public string name; public bool def; }
public static class Snd {
  static IMMDeviceEnumerator En() { return (IMMDeviceEnumerator)(object)new MMDeviceEnumeratorCo(); }
  static IAudioEndpointVolume Ep(int flow) {
    IMMDevice d; if (En().GetDefaultAudioEndpoint(flow, 1, out d) != 0 || d == null) return null;
    var iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A"); object o; d.Activate(ref iid, 1, IntPtr.Zero, out o); return (IAudioEndpointVolume)o;
  }
  static string Id(IMMDevice d) { string s; d.GetId(out s); return s; }
  static string Name(IMMDevice d) {
    try { IPropertyStore ps; d.OpenPropertyStore(0, out ps); var k = new PKEY { g = new Guid("a45c254e-df1c-4efd-8020-67d146a850e0"), pid = 14 }; PV v; ps.GetValue(ref k, out v);
      return v.vt == 31 ? Marshal.PtrToStringUni(v.p) : "?"; } catch { return "?"; }
  }
  public static int Get(int flow, out bool mute) { mute = false; var e = Ep(flow); if (e == null) return -1; float f; e.GetMasterVolumeLevelScalar(out f); e.GetMute(out mute); return (int)Math.Round(f * 100); }
  public static void Set(int flow, int v) { var e = Ep(flow); if (e == null) return; var g = Guid.Empty; e.SetMasterVolumeLevelScalar(Math.Max(0, Math.Min(100, v)) / 100f, ref g); }
  public static void Mute(int flow, bool m) { var e = Ep(flow); if (e == null) return; var g = Guid.Empty; e.SetMute(m, ref g); }
  public static List<Dev> List(int flow) {
    var r = new List<Dev>(); var en = En(); string defId = "";
    IMMDevice dd; if (en.GetDefaultAudioEndpoint(flow, 1, out dd) == 0 && dd != null) defId = Id(dd);
    IMMDeviceCollection c; if (en.EnumAudioEndpoints(flow, 1, out c) != 0) return r; uint n; c.GetCount(out n);
    for (uint i = 0; i < n; i++) { IMMDevice d; c.Item(i, out d); var id = Id(d); r.Add(new Dev { id = id, name = Name(d), def = id == defId }); }
    return r;
  }
  public static void Default(string id) { var p = (IPolicyConfig)(object)new PolicyConfigCo(); for (int role = 0; role < 3; role++) p.SetDefaultEndpoint(id, role); }
}
public static class Ddc { // external screens: DDC/CI through the graphics driver
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct PM { public IntPtr h; [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string d; }
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int l, t, r, b; }
  delegate bool MEP(IntPtr m, IntPtr dc, ref RC r, IntPtr data);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MEP cb, IntPtr data);
  [DllImport("dxva2.dll")] static extern bool GetNumberOfPhysicalMonitorsFromHMONITOR(IntPtr m, out uint n);
  [DllImport("dxva2.dll")] static extern bool GetPhysicalMonitorsFromHMONITOR(IntPtr m, uint n, [Out] PM[] a);
  [DllImport("dxva2.dll")] static extern bool GetMonitorBrightness(IntPtr h, out uint mn, out uint cur, out uint mx);
  [DllImport("dxva2.dll")] static extern bool SetMonitorBrightness(IntPtr h, uint v);
  static List<IntPtr> mons;
  static List<IntPtr> Mons() {
    if (mons != null) return mons; mons = new List<IntPtr>(); var hs = new List<IntPtr>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr m, IntPtr dc, ref RC r, IntPtr data) => { hs.Add(m); return true; }, IntPtr.Zero);
    foreach (var m in hs) { uint n; if (!GetNumberOfPhysicalMonitorsFromHMONITOR(m, out n) || n == 0) continue; var a = new PM[n]; if (!GetPhysicalMonitorsFromHMONITOR(m, n, a)) continue;
      foreach (var p in a) { uint mn, cur, mx; if (GetMonitorBrightness(p.h, out mn, out cur, out mx)) mons.Add(p.h); } }
    return mons;
  }
  public static int Get(out int count) { var ms = Mons(); count = ms.Count; foreach (var h in ms) { uint mn, cur, mx; if (GetMonitorBrightness(h, out mn, out cur, out mx) && mx > mn) return (int)Math.Round((cur - mn) * 100.0 / (mx - mn)); } return -1; }
  public static void Set(int v) { foreach (var h in Mons()) { uint mn, cur, mx; if (GetMonitorBrightness(h, out mn, out cur, out mx)) SetMonitorBrightness(h, (uint)(mn + (mx - mn) * Math.Max(0, Math.Min(100, v)) / 100)); } }
  public static void Reset() { mons = null; }
}
"@
} catch { [Console]::Out.WriteLine((@{ t = 'err'; m = 'compile: ' + $_.Exception.Message } | ConvertTo-Json -Compress)); [Console]::Out.Flush(); exit 1 }
function DevList($f) { @([Snd]::List($f) | ForEach-Object { @{ id = [string]$_.id; name = [string]$_.name; def = [bool]$_.def } }) }
function Err($m) { [Console]::Out.WriteLine((@{ t = 'err'; m = [string]$m } | ConvertTo-Json -Compress)); [Console]::Out.Flush() }
function Out1($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 4)); [Console]::Out.Flush() } # written directly: PowerShell would wrap long lines
function WmiBright { try { $b = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1; if ($b) { return [int]$b.CurrentBrightness } } catch {} ; return -1 }
function GetBright {
  $w = WmiBright; $n = 0; $d = [Ddc]::Get([ref]$n)
  $v = if ($w -ge 0) { $w } else { $d }
  Out1 @{ t = 'br'; v = $v; n = $n + [int]($w -ge 0) }
}
function SetBright($v) {
  try { $m = Get-CimInstance -Namespace root/wmi -ClassName WmiMonitorBrightnessMethods -ErrorAction Stop; if ($m) { $m | Invoke-CimMethod -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte]$v } | Out-Null } } catch {}
  try { [Ddc]::Set($v) } catch {}
}
$in = [Console]::In; $task = $in.ReadLineAsync(); $last = ''; $tick = 0
while ($true) {
  if ($task.IsCompleted) {
    $line = $task.Result; if ($line -eq $null) { break }
    $task = $in.ReadLineAsync()
    try {
      $a = $line.Trim() -split ' ', 3
      switch ($a[0]) {
        'list' { Out1 @{ 't' = 'dev'; 'out' = @(DevList 0); 'in' = @(DevList 1) } }
        'vol' { [Snd]::Set([int]($a[1] -eq 'in'), [int]$a[2]); $tick = 99 }
        'mute' { [Snd]::Mute([int]($a[1] -eq 'in'), $a[2] -eq '1'); $tick = 99 }
        'def' { [Snd]::Default($a[1]); Out1 @{ 't' = 'dev'; 'out' = @(DevList 0); 'in' = @(DevList 1) }; $tick = 99 }
        'bright' { SetBright ([int]$a[1]) }
        'getbright' { [Ddc]::Reset(); GetBright }
      }
    } catch { Err ($line + ': ' + $_.Exception.Message) }
  }
  if (++$tick -ge 8) {
    $tick = 0
    try {
      $m = $false; $v = [Snd]::Get(0, [ref]$m); $im = $false; $iv = [Snd]::Get(1, [ref]$im)
      $o = @{ t = 'vol'; v = $v; m = [bool]$m; iv = $iv; im = [bool]$im } | ConvertTo-Json -Compress
      if ($o -ne $last) { [Console]::Out.WriteLine($o); [Console]::Out.Flush(); $last = $o }
    } catch {}
  }
  Start-Sleep -Milliseconds 40
}
