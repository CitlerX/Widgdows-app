# One media command for the current player: shuffle or repeat on/off (play, pause, next and previous are media keys)
param([string]$cmd = '')
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(-1) | Out-Null; $t.Result }
$mgrType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
[Windows.Media.MediaPlaybackAutoRepeatMode, Windows.Media, ContentType = WindowsRuntime] | Out-Null
$mgr = Await ($mgrType::RequestAsync()) $mgrType
$s = $mgr.GetCurrentSession(); if (-not $s) { exit }
$pi = $s.GetPlaybackInfo()
if ($cmd -eq 'shuffle') { Await ($s.TryChangeShuffleActiveAsync(-not [bool]$pi.IsShuffleActive)) ([bool]) | Out-Null }
elseif ($cmd -eq 'repeat') { $next = if ([int]$pi.AutoRepeatMode -eq 0) { [Windows.Media.MediaPlaybackAutoRepeatMode]::List } else { [Windows.Media.MediaPlaybackAutoRepeatMode]::None }; Await ($s.TryChangeAutoRepeatModeAsync($next)) ([bool]) | Out-Null }
