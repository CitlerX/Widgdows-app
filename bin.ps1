# Counts the items in the Recycle Bin and writes one JSON line whenever the number changes
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$sh = New-Object -ComObject Shell.Application
$last = -1
while ($true) {
  try {
    $n = @($sh.NameSpace(10).Items()).Count
    if ($n -ne $last) { '{"n":' + $n + '}'; [Console]::Out.Flush(); $last = $n }
  } catch {}
  Start-Sleep -Seconds 2
}
