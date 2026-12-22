# Reads one path per line and answers with one line: a 128 px PNG (base64) of its icon, or nothing when Windows only has a small one. Ends when its input closes.
. (Join-Path $PSScriptRoot 'addtype.ps1')
Add-Cached 'icon' @('System.Drawing') @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
public static class Ico {
  [StructLayout(LayoutKind.Sequential)] public struct SZ { public int cx, cy; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IFactory { [PreserveSig] int GetImage(SZ size, int flags, out IntPtr hbm); }
  [StructLayout(LayoutKind.Sequential)] struct BIH { public int biSize, biWidth, biHeight; public short biPlanes, biBitCount; public int biCompression, biSizeImage, biXPels, biYPels, biClrUsed, biClrImportant; }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string path, IntPtr bc, ref Guid iid, [MarshalAs(UnmanagedType.Interface)] out IFactory item);
  [DllImport("gdi32.dll")] static extern int GetDIBits(IntPtr dc, IntPtr bmp, int start, int lines, byte[] bits, ref BIH bi, int usage);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr h);
  [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr h, IntPtr dc);
  public static string Get(string path) {
    Guid iid = new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"); IFactory f; SHCreateItemFromParsingName(path, IntPtr.Zero, ref iid, out f);
    const int N = 256; SZ s; s.cx = N; s.cy = N; IntPtr h; if (f.GetImage(s, 4, out h) != 0 || h == IntPtr.Zero) return ""; // 4: the icon, never a picture of what is in the file
    byte[] b = new byte[N * N * 4];
    try {
      BIH bi = new BIH(); bi.biSize = 40; bi.biWidth = N; bi.biHeight = -N; bi.biPlanes = 1; bi.biBitCount = 32;
      IntPtr dc = GetDC(IntPtr.Zero); int got = GetDIBits(dc, h, 0, N, b, ref bi, 0); ReleaseDC(IntPtr.Zero, dc); if (got != N) return "";
    } finally { DeleteObject(h); }
    int x0 = N, x1 = -1, y0 = N, y1 = -1; // an old program's 32 or 48 px icon sits alone in a 256 px frame
    for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) if (b[(y * N + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (Math.Max(x1 - x0, y1 - y0) < N * 0.55) return "";
    using (Bitmap big = new Bitmap(N, N, PixelFormat.Format32bppPArgb)) using (Bitmap o = new Bitmap(128, 128, PixelFormat.Format32bppPArgb)) {
      BitmapData d = big.LockBits(new Rectangle(0, 0, N, N), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb); Marshal.Copy(b, 0, d.Scan0, b.Length); big.UnlockBits(d);
      using (Graphics g = Graphics.FromImage(o)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(big, new Rectangle(0, 0, 128, 128)); }
      using (MemoryStream m = new MemoryStream()) { o.Save(m, ImageFormat.Png); return Convert.ToBase64String(m.ToArray()); }
    }
  }
}
"@
$in = New-Object IO.StreamReader([Console]::OpenStandardInput(), [Text.Encoding]::UTF8)
while ($null -ne ($p = $in.ReadLine())) { $r = ''; try { $r = [Ico]::Get($p) } catch {}; [Console]::Out.WriteLine($r); [Console]::Out.Flush() }
