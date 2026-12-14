# Shared by the Widgdows helper scripts: compiles their C# once and keeps the result as a DLL in
# %APPDATA%\Widgdows\pscache, so later starts (also right after you turn on the PC) don't run the C# compiler again.
function Add-Cached([string]$Name, [string[]]$Refs, [string]$Code) {
  $dir = Join-Path $env:APPDATA 'Widgdows\pscache'
  try { New-Item -ItemType Directory -Force -Path $dir | Out-Null } catch {}
  $sha = [BitConverter]::ToString((New-Object System.Security.Cryptography.SHA1Managed).ComputeHash([Text.Encoding]::UTF8.GetBytes($Code + '|' + ($Refs -join ',') + '|' + $PSVersionTable.CLRVersion))).Replace('-', '').Substring(0, 16)
  $dll = Join-Path $dir "$Name-$sha.dll"
  if (Test-Path -LiteralPath $dll) { try { Add-Type -Path $dll -ErrorAction Stop; return } catch {} }
  try {
    Get-ChildItem -Path $dir -Filter "$Name-*.dll" -ErrorAction SilentlyContinue | Where-Object { $_.FullName -ne $dll } | Remove-Item -Force -ErrorAction SilentlyContinue
    if ($Refs.Count) { Add-Type -TypeDefinition $Code -ReferencedAssemblies $Refs -OutputAssembly $dll -OutputType Library -ErrorAction Stop }
    else { Add-Type -TypeDefinition $Code -OutputAssembly $dll -OutputType Library -ErrorAction Stop }
    try { Add-Type -Path $dll -ErrorAction Stop } catch {}
  } catch {
    if ($Refs.Count) { Add-Type -TypeDefinition $Code -ReferencedAssemblies $Refs -ErrorAction Stop } else { Add-Type -TypeDefinition $Code -ErrorAction Stop }
  }
}
