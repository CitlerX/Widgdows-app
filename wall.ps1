# Sets the Windows desktop wallpaper (used by the macOS-style Settings window). Argument: full path of the picture.
param([string]$p)
if (-not (Test-Path -LiteralPath $p)) { exit 1 }
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'wall' @() @"
using System.Runtime.InteropServices;
public static class WP { [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool SystemParametersInfo(int a, int b, string c, int d); }
"@
[WP]::SystemParametersInfo(20, 0, (Resolve-Path -LiteralPath $p).Path, 3) | Out-Null
