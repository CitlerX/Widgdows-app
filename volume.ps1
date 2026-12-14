# Watches the Windows master volume and writes one JSON line when it changes (volume level 0-100 and mute)
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'volume' @() @"
using System;
using System.Runtime.InteropServices;
[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator { int NotImpl1(); [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice); }
[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice { [PreserveSig] int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface); }
[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int f1(); int f2(); int f3(); int f4(); int f5(); int f6(); int f7(); int f8(); int f9(); int f10(); int f11(); int f12();
  [PreserveSig] int GetMasterVolumeLevelScalar(out float pfLevel);
  int f14();
  [PreserveSig] int GetMute([MarshalAs(UnmanagedType.Bool)] out bool pbMute);
}
[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorComObject { }
public static class Vol {
  public static IAudioEndpointVolume Get() {
    var en = (IMMDeviceEnumerator)(object)new MMDeviceEnumeratorComObject();
    IMMDevice dev; en.GetDefaultAudioEndpoint(0, 1, out dev);
    var iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A"); object o;
    dev.Activate(ref iid, 1, IntPtr.Zero, out o);
    return (IAudioEndpointVolume)o;
  }
}
"@
$ev = [Vol]::Get()
$last = ''
while ($true) {
  try {
    $f = 0.0; $ev.GetMasterVolumeLevelScalar([ref]$f) | Out-Null
    $m = $false; $ev.GetMute([ref]$m) | Out-Null
    $line = @{ v = [int][math]::Round($f * 100); m = [bool]$m } | ConvertTo-Json -Compress
    if ($line -ne $last) { $line; [Console]::Out.Flush(); $last = $line }
  } catch { $ev = [Vol]::Get() }
  Start-Sleep -Milliseconds 300
}
