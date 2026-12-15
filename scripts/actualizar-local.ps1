# Consulta los precios desde este PC y sube los cambios a GitHub.
# Hace falta porque MediaMarkt y Wallapop bloquean (403) a los servidores de GitHub Actions.
# Lo lanza cada hora la tarea programada "CatalogoSwitch2-precios" (ver README, "Actualización desde tu PC").
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8  # para leer bien la salida de node (tildes, "·")
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
New-Item -ItemType Directory -Force (Join-Path $raiz '.cache') | Out-Null
$registro = Join-Path $raiz '.cache\actualizar-local.log'
function Anotar([string]$texto) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $texto" | Add-Content -Path $registro -Encoding utf8 }

# Una sola ejecución a la vez (el cerrojo caduca a las 2 horas por si una se quedó colgada)
$cerrojo = Join-Path $raiz '.cache\actualizar-local.lock'
if ((Test-Path $cerrojo) -and (Get-Item $cerrojo).LastWriteTime -gt (Get-Date).AddHours(-2)) { Anotar 'Omitida: ya hay otra en marcha'; exit 0 }
Set-Content -Path $cerrojo -Value $PID

try {
    # Si estás trabajando en el proyecto (cambios sin subir), no se toca nada
    if (git status --porcelain) { Anotar 'Omitida: hay cambios sin subir en el repositorio'; exit 0 }
    git pull --rebase --quiet 2>&1 | Out-Null

    node scripts/update-prices.js *> (Join-Path $raiz '.cache\ultima-consulta-local.log')
    if ($LASTEXITCODE -ne 0) { Anotar "Error en update-prices.js (código $LASTEXITCODE): ver .cache\ultima-consulta-local.log"; git checkout -- . 2>&1 | Out-Null; exit 1 }
    $resumen = (Select-String -Path (Join-Path $raiz '.cache\ultima-consulta-local.log') -Pattern '^Nuevo:' | Select-Object -Last 1).Line

    # Como en GitHub Actions: solo se sube algo si cambian los juegos o los precios
    git diff --quiet -- src/data/games.json PRECIOS.md
    if ($LASTEXITCODE -eq 0) { git checkout -- . 2>&1 | Out-Null; Anotar "Sin cambios. $resumen"; exit 0 }

    git add src/data/games.json src/data/historial.json src/data/meta.json PRECIOS.md
    git commit --quiet -m "Precios actualizados desde el PC $(Get-Date -Format 'yyyy-MM-dd HH:mm')" 2>&1 | Out-Null
    git pull --rebase --quiet 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        # Choque con una actualización de GitHub Actions: se descarta esta y se reintenta en la próxima hora
        git rebase --abort 2>&1 | Out-Null
        git reset --hard --quiet origin/main 2>&1 | Out-Null
        Anotar 'Descartada: conflicto con una actualización de GitHub Actions'
        exit 0
    }
    git push --quiet 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { Anotar "Subida. $resumen" } else { Anotar 'Error al subir a GitHub (git push)' }
}
finally {
    Remove-Item -Path $cerrojo -ErrorAction SilentlyContinue
}
