Add-Type -AssemblyName System.Drawing
foreach ($size in 192, 512) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#12283a'))
  $mint = [System.Drawing.ColorTranslator]::FromHtml('#52e2b3')
  $pen = [System.Drawing.Pen]::new($mint, $size * 0.045)
  $brush = [System.Drawing.SolidBrush]::new($mint)
  $graphics.DrawEllipse($pen, [single]($size * .252), [single]($size * .252), [single]($size * .496), [single]($size * .496))
  $points = [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new($size * .602, $size * .398),
    [System.Drawing.PointF]::new($size * .539, $size * .539),
    [System.Drawing.PointF]::new($size * .398, $size * .602),
    [System.Drawing.PointF]::new($size * .461, $size * .461)
  )
  $graphics.FillPolygon($brush, $points)
  $bitmap.Save((Join-Path $PWD "public/icons/app-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $pen.Dispose()
  $brush.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}
