Add-Type -AssemblyName System.Drawing

$srcPath = "C:\Users\User\.gemini\antigravity\brain\34038321-aabb-4d96-af78-7bd76471daef\.user_uploaded\media_1795871253365_25211b96.jpg"
$src = [System.Drawing.Image]::FromFile($srcPath)

function Resize-Image($img, $w, $h) {
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($img, 0, 0, $w, $h)
    $g.Dispose()
    return $bmp
}

function Image-ToPngBytes($bmp) {
    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $bytes = $ms.ToArray()
    $ms.Dispose()
    return $bytes
}

# 1. High-Res Logo
Write-Host "Creating public/logo.png..."
$logoBmp = Resize-Image $src 1024 1024
$logoBmp.Save("public/logo.png", [System.Drawing.Imaging.ImageFormat]::Png)
$logoBmp.Dispose()

# 2. Tauri Icons
Write-Host "Creating Tauri PNG icons..."
$sizes = @(
    @{ W = 32; H = 32; Path = "src-tauri/icons/32x32.png" },
    @{ W = 128; H = 128; Path = "src-tauri/icons/128x128.png" },
    @{ W = 256; H = 256; Path = "src-tauri/icons/128x128@2x.png" },
    @{ W = 512; H = 512; Path = "src-tauri/icons/icon.png" }
)

foreach ($s in $sizes) {
    $b = Resize-Image $src $s.W $s.H
    $b.Save($s.Path, [System.Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
}

# 3. Multi-resolution Windows ICO (16, 32, 48, 64, 128, 256)
Write-Host "Building multi-resolution icon.ico..."
$icoSizes = @(16, 32, 48, 64, 128, 256)
$icoBuffers = @()

foreach ($sz in $icoSizes) {
    $b = Resize-Image $src $sz $sz
    $bytes = Image-ToPngBytes $b
    $b.Dispose()
    $icoBuffers += ,@($sz, $bytes)
}

$msIco = New-Object System.IO.MemoryStream
$bw = New-Object System.IO.BinaryWriter($msIco)

# ICONDIR header (6 bytes)
$bw.Write([uint16]0) # Reserved
$bw.Write([uint16]1) # Type (1 = ICO)
$bw.Write([uint16]$icoBuffers.Count) # Count

$offset = 6 + (16 * $icoBuffers.Count)

foreach ($item in $icoBuffers) {
    $sz = $item[0]
    $data = $item[1]
    
    $bw.Write([byte]($sz % 256)) # Width (0 for 256)
    $bw.Write([byte]($sz % 256)) # Height (0 for 256)
    $bw.Write([byte]0)           # Color count
    $bw.Write([byte]0)           # Reserved
    $bw.Write([uint16]1)         # Color planes
    $bw.Write([uint16]32)        # Bit count
    $bw.Write([uint32]$data.Length) # Bytes in res
    $bw.Write([uint32]$offset)      # Offset
    
    $offset += $data.Length
}

foreach ($item in $icoBuffers) {
    $data = $item[1]
    $bw.Write($data)
}

$bw.Flush()
$icoBytes = $msIco.ToArray()
$bw.Dispose()
$msIco.Dispose()

[System.IO.File]::WriteAllBytes("src-tauri/icons/icon.ico", $icoBytes)
[System.IO.File]::WriteAllBytes("public/favicon.ico", $icoBytes)

$src.Dispose()
Write-Host "All icons generated successfully!"
