# Reads what is playing in Windows (Spotify, browser, etc.) and writes one JSON line every 2 seconds
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$mgrType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$propType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$mgr = Await ($mgrType::RequestAsync()) $mgrType
while ($true) {
  try {
    $s = $mgr.GetCurrentSession()
    if ($s) {
      $p = Await ($s.TryGetMediaPropertiesAsync()) $propType
      $pi = $s.GetPlaybackInfo(); $playing = ($pi.PlaybackStatus -eq 'Playing'); $shuf = $false; $rep = $false; try { $shuf = [bool]$pi.IsShuffleActive; $rep = [int]$pi.AutoRepeatMode -ne 0 } catch {}
      $pos = 0; $dur = 0
      try { $tl = $s.GetTimelineProperties(); $pos = [int]$tl.Position.TotalSeconds; $dur = [int]$tl.EndTime.TotalSeconds } catch {}
      [Console]::Out.WriteLine((@{ title = $p.Title; artist = $p.Artist; playing = $playing; pos = $pos; dur = $dur; shuffle = $shuf; repeat = $rep } | ConvertTo-Json -Compress)) # direct: PowerShell would wrap long song titles
    } else { [Console]::Out.WriteLine('{}') }
  } catch { [Console]::Out.WriteLine('{}') }
  [Console]::Out.Flush()
  Start-Sleep -Seconds 2
}
