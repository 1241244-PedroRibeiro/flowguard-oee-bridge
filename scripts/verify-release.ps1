#requires -Version 5.1
param()
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
foreach ($command in @('docker', 'node', 'pnpm')) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) { throw "Comando em falta: $command" }
}
function Invoke-CheckedCommand {
    param([string]$Executable, [string[]]$Arguments)
    & $Executable @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Executable terminou com código $LASTEXITCODE" }
}
$containerId = $null
$previousUrl = $env:BRIDGE_TEST_DATABASE_URL
$randomBytes = New-Object byte[] 24
$randomGenerator = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $randomGenerator.GetBytes($randomBytes) } finally { $randomGenerator.Dispose() }
$password = [BitConverter]::ToString($randomBytes).Replace('-', '').ToLowerInvariant()
try {
    Invoke-CheckedCommand 'docker' @('info', '--format', '{{.ServerVersion}}')
    $containerId = (& docker run --detach --rm --publish '127.0.0.1::5432' --env "POSTGRES_PASSWORD=$password" --env 'POSTGRES_USER=bridge' --env 'POSTGRES_DB=bridge' postgres:16-alpine).Trim()
    if ($LASTEXITCODE -ne 0 -or $containerId -notmatch '^[a-f0-9]{64}$') { throw 'Não foi possível criar o PostgreSQL descartável.' }
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        & docker exec $containerId pg_isready -U bridge -d bridge *> $null
        if ($LASTEXITCODE -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'PostgreSQL não ficou disponível.' }
    $binding = (& docker port $containerId '5432/tcp').Trim()
    if ($LASTEXITCODE -ne 0 -or $binding -notmatch '^127\.0\.0\.1:(\d+)$') { throw 'Porta PostgreSQL inválida.' }
    $env:BRIDGE_TEST_DATABASE_URL = "postgresql://bridge:${password}@127.0.0.1:$($Matches[1])/bridge"
    foreach ($step in @(@('install','--frozen-lockfile'), @('typecheck'), @('build'), @('test'), @('test:postgres'), @('test:bruno'))) {
        Invoke-CheckedCommand 'pnpm' $step
    }
    Write-Output 'Verificações concluídas.'
} finally {
    $env:BRIDGE_TEST_DATABASE_URL = $previousUrl
    if ($containerId -match '^[a-f0-9]{64}$') {
        & docker stop $containerId | Out-Null
        if ($LASTEXITCODE -ne 0) { Write-Warning "Não foi possível parar o contentor de teste $containerId" }
    }
}
