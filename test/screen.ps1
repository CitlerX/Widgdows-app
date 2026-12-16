# Prints how bright the whole Windows screen is (0-255) and saves a picture of it: catches a screen that went black
param([string]$out)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
$b = [Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object Drawing.Bitmap $b.Width, $b.Height
[Drawing.Graphics]::FromImage($bmp).CopyFromScreen($b.X, $b.Y, 0, 0, $bmp.Size)
$s = 0; $n = 0
for ($x = 5; $x -lt $b.Width; $x += 37) { for ($y = 5; $y -lt $b.Height; $y += 37) { $p = $bmp.GetPixel($x, $y); $s += $p.R + $p.G + $p.B; $n++ } }
if ($out) { $bmp.Save($out) }
[int]($s / $n / 3)
