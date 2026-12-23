param([Parameter(Mandatory)][string]$OutputDirectory, [Parameter(Mandatory)][guid]$Identity)
$ErrorActionPreference = 'Stop'
$product = "InkstoneTest-$Identity"
$install = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) "Programs\$product"
$executable = Join-Path $install "$product.exe"
$uninstaller = Join-Path $install "Uninstall $product.exe"
$registration = "Software\Microsoft\Windows\CurrentVersion\Uninstall\$Identity"
$location = "Software\$Identity"
$data = Join-Path ([Environment]::GetFolderPath('ApplicationData')) $product.ToLowerInvariant()
$cache = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ($product.ToLowerInvariant() + '-updater')
$marker = Join-Path $data 'session.txt'
$links = @('DesktopDirectory', 'Programs') | ForEach-Object { Join-Path ([Environment]::GetFolderPath($_)) "$product.lnk" }
$shell = New-Object -ComObject WScript.Shell
$protocol = 'HKCU:\Software\Classes\dsh\shell\open\command'
function Get-HarnessCommand {
    if (Test-Path -LiteralPath $protocol) { (Get-Item -LiteralPath $protocol).GetValue('') }
}
$originalCommand = Get-HarnessCommand

function Get-InstallerHash([string]$Path) {
    $digest = [Security.Cryptography.SHA256]::Create()
    try { [Convert]::ToBase64String($digest.ComputeHash([IO.File]::ReadAllBytes($Path))) }
    finally { $digest.Dispose() }
}

function Invoke-Installer([string]$Path) {
    $process = Start-Process -FilePath $Path -ArgumentList '/S', '/currentuser' -WindowStyle Hidden -PassThru -Wait
    if ($process.ExitCode -ne 0) { throw "Installer failed ($($process.ExitCode)): $Path" }
}

function Assert-Installation([string]$Version) {
    $entry = Get-ItemProperty -LiteralPath "HKCU:\$registration"
    $directory = (Get-ItemProperty -LiteralPath "HKCU:\$location").InstallLocation.TrimEnd('\')
    if ($directory -ne $install -or $entry.DisplayVersion -ne $Version -or $entry.DisplayName -notlike "$product*") {
        throw "Unexpected registration for $product $Version"
    }
    if ($entry.UninstallString -ne ('"' + $uninstaller + '" /currentuser') -or !(Test-Path -LiteralPath $uninstaller)) {
        throw 'Unexpected uninstaller'
    }
    if (!(Test-Path -LiteralPath $executable) -or (Get-Content -LiteralPath (Join-Path $install 'version.txt') -Raw) -ne $Version) {
        throw 'Missing or stale payload'
    }
    foreach ($link in $links) {
        if ($shell.CreateShortcut($link).TargetPath -ne $executable) { throw "Unexpected shortcut: $link" }
    }
    if (Test-Path -LiteralPath (Join-Path $install 'launched.txt')) { throw 'Installer launched the payload' }
    if ((Get-Content -LiteralPath $marker -Raw) -ne $product) { throw 'User data changed' }
}

foreach ($path in @($install, $data, $cache, "HKCU:\$registration", "HKCU:\$location", "HKLM:\$registration", "HKLM:\$location") + $links) {
    if (Test-Path -LiteralPath $path) { throw "Test identity in use: $product" }
}
New-Item -ItemType Directory -Path $data | Out-Null
Set-Content -LiteralPath $marker -Value $product -NoNewline
try {
    foreach ($version in '1.0.0', '1.1.0') {
        $installer = Join-Path $OutputDirectory "$version\inkstone-test.exe"
        Invoke-Installer $installer
        Assert-Installation $version
        Write-Output "Verified $version registration, payload, shortcuts and retained data."
    }
} finally {
    if ((Test-Path -LiteralPath $uninstaller -PathType Leaf) -and
        (Get-Item -LiteralPath $install).LinkType -eq $null -and (Get-Item -LiteralPath $uninstaller).LinkType -eq $null -and
        (Get-ItemProperty -LiteralPath "HKCU:\$location").InstallLocation.TrimEnd('\') -eq $install) {
        Invoke-Installer $uninstaller
    }
    if ((Get-Content -LiteralPath $marker -Raw) -ne $product) { throw 'User data did not survive uninstall' }
    Remove-Item -LiteralPath $marker
    [IO.Directory]::Delete($data)
    if (Test-Path -LiteralPath $cache) {
        $cached = Join-Path $cache 'installer.exe'
        if ((Get-Item -LiteralPath $cache).LinkType -or (Get-Item -LiteralPath $cached).LinkType -or
            (Get-InstallerHash $cached) -ne (Get-InstallerHash $installer)) {
            throw "Unexpected test installer cache: $cache"
        }
        Remove-Item -LiteralPath $cached
        [IO.Directory]::Delete($cache)
    }
}
foreach ($path in @($install, "HKCU:\$registration", "HKCU:\$location") + $links) {
    if (Test-Path -LiteralPath $path) { throw "Uninstall left $path" }
}
if ((Get-HarnessCommand) -ne $originalCommand) { throw 'Harness protocol changed' }
Write-Output 'Verified uninstall, retained data and unchanged Harness protocol.'
