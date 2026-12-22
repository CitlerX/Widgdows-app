# Creates or removes the Widgdows shortcuts on the desktop and in the Start menu.
param([string]$Mode, [string]$Dest)
$sh = New-Object -ComObject WScript.Shell
foreach ($dir in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))) {
  $lnk = Join-Path $dir 'Widgdows.lnk'
  if ($Mode -eq 'add') {
    $s = $sh.CreateShortcut($lnk); $s.TargetPath = Join-Path $Dest 'Widgdows.exe'; $s.WorkingDirectory = $Dest
    $s.Description = 'Widgdows'; $s.Save()
  } else { Remove-Item $lnk -ErrorAction SilentlyContinue }
}
