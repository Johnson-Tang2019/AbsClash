[CmdletBinding()]
param(
    [string]$Destination = (Join-Path $PSScriptRoot 'clash-verge-flui'),
    [switch]$Build
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$baseCommit = 'e04fae62d961e2fda8dd71b1e792499828e8e0cd'
$upstream = 'https://github.com/clash-verge-rev/clash-verge-rev.git'
$patchFile = Join-Path $PSScriptRoot 'clash-verge-flui.patch'
$buildConfig = Join-Path $PSScriptRoot 'local-build.json'

function Invoke-CheckedNative {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$Program failed with exit code $LASTEXITCODE."
    }
}

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw 'Install Git for Windows first and open a new PowerShell window.'
}
if (-not (Test-Path -LiteralPath $patchFile -PathType Leaf)) {
    throw 'The patch must be next to prepare-source.ps1.'
}
if (Test-Path -LiteralPath $Destination) {
    throw 'Destination already exists. Choose a NEW folder with -Destination; existing work is never overwritten.'
}
if ($Build) {
    foreach ($program in @('node', 'pnpm', 'cargo')) {
        if (-not (Get-Command $program -ErrorAction SilentlyContinue)) {
            throw "Missing $program. Complete the Windows prerequisites in README.md first."
        }
    }
}

$newDirectory = New-Item -ItemType Directory -Path $Destination
$resolvedDestination = $newDirectory.FullName
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'init')
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'config', 'core.autocrlf', 'false')
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'remote', 'add', 'origin', $upstream)
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'fetch', '--depth', '1', 'origin', $baseCommit)
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'checkout', '-b', 'custom/flui-app-traffic', 'FETCH_HEAD')
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'apply', '--check', $patchFile)
Invoke-CheckedNative -Program git -Arguments @('-C', $resolvedDestination, 'apply', $patchFile)

Write-Host "Prepared custom source at: $resolvedDestination"
Write-Host 'No installed application, proxy settings, or remote repository was changed.'

if ($Build) {
    Push-Location -LiteralPath $resolvedDestination
    try {
        Invoke-CheckedNative -Program pnpm -Arguments @('install', '--frozen-lockfile')
        Invoke-CheckedNative -Program pnpm -Arguments @('run', 'prebuild')
        Invoke-CheckedNative -Program pnpm -Arguments @('gen:contract')
        Invoke-CheckedNative -Program pnpm -Arguments @('typecheck')
        Invoke-CheckedNative -Program pnpm -Arguments @('exec', 'vitest', 'run', 'src/utils/app-traffic.test.ts', 'src/utils/ip-reputation.test.ts')
        Invoke-CheckedNative -Program cargo -Arguments @('test', '-p', 'clash-verge', 'core::app_traffic::model::tests', '--locked')
        Invoke-CheckedNative -Program pnpm -Arguments @('exec', 'tauri', 'build', '--config', $buildConfig)
        Write-Host "Installer output: $resolvedDestination\target\release\bundle\nsis"
        Write-Host 'The installer is not launched automatically.'
    }
    finally {
        Pop-Location
    }
}
