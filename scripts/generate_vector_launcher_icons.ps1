Add-Type -AssemblyName System.Drawing

function Create-VectorCrossLauncherIcon($destPath, $size, $isRound) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.Clear([System.Drawing.Color]::Transparent)

    # Primary brand pharmacy green background #15803D (RGB 21, 128, 61)
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 21, 128, 61))

    if ($isRound) {
        $g.FillEllipse($bgBrush, 0, 0, $size, $size)
    } else {
        $cornerRad = $size * 0.28
        $path = New-Object System.Drawing.Drawing2D.GraphicsPath
        $d = $cornerRad * 2
        $path.AddArc(0, 0, $d, $d, 180, 90)
        $path.AddArc($size - $d, 0, $d, $d, 270, 90)
        $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
        $path.AddArc(0, $size - $d, $d, $d, 90, 90)
        $path.CloseFigure()
        $g.FillPath($bgBrush, $path)
        $path.Dispose()
    }
    $bgBrush.Dispose()

    # White cross
    $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)
    
    $crossSize = $size * 0.5
    $thickness = $crossSize * 0.32
    $radius = $thickness * 0.32
    $offsetX = ($size - $crossSize) / 2
    $offsetY = ($size - $crossSize) / 2

    # Vertical bar
    $vRectX = $offsetX + ($crossSize - $thickness) / 2
    $vRectY = $offsetY
    $vPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $vd = $radius * 2
    $vPath.AddArc($vRectX, $vRectY, $vd, $vd, 180, 90)
    $vPath.AddArc($vRectX + $thickness - $vd, $vRectY, $vd, $vd, 270, 90)
    $vPath.AddArc($vRectX + $thickness - $vd, $vRectY + $crossSize - $vd, $vd, $vd, 0, 90)
    $vPath.AddArc($vRectX, $vRectY + $crossSize - $vd, $vd, $vd, 90, 90)
    $vPath.CloseFigure()
    $g.FillPath($whiteBrush, $vPath)
    $vPath.Dispose()

    # Horizontal bar
    $hRectX = $offsetX
    $hRectY = $offsetY + ($crossSize - $thickness) / 2
    $hPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $hd = $radius * 2
    $hPath.AddArc($hRectX, $hRectY, $hd, $hd, 180, 90)
    $hPath.AddArc($hRectX + $crossSize - $hd, $hRectY, $hd, $hd, 270, 90)
    $hPath.AddArc($hRectX + $crossSize - $hd, $hRectY + $thickness - $hd, $hd, $hd, 0, 90)
    $hPath.AddArc($hRectX, $hRectY + $thickness - $hd, $hd, $hd, 90, 90)
    $hPath.CloseFigure()
    $g.FillPath($whiteBrush, $hPath)
    $hPath.Dispose()

    $whiteBrush.Dispose()
    $g.Dispose()
    $bmp.Save($destPath, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
}

$densities = @(
    @{ Name = "mipmap-mdpi"; Size = 48 },
    @{ Name = "mipmap-hdpi"; Size = 72 },
    @{ Name = "mipmap-xhdpi"; Size = 96 },
    @{ Name = "mipmap-xxhdpi"; Size = 144 },
    @{ Name = "mipmap-xxxhdpi"; Size = 192 }
)

foreach ($d in $densities) {
    $dir = Join-Path "android/app/src/main/res" $d.Name
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir | Out-Null
    }
    
    $icLauncher = Join-Path $dir "ic_launcher.png"
    $icLauncherRound = Join-Path $dir "ic_launcher_round.png"
    
    Create-VectorCrossLauncherIcon $icLauncher $d.Size $false
    Create-VectorCrossLauncherIcon $icLauncherRound $d.Size $true
    Write-Host "Generated vector launcher icon for $($d.Name) ($($d.Size)x$($d.Size))"
}

Write-Host "Vector launcher icons generated successfully!"
