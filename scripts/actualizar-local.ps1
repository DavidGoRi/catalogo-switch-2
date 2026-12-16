﻿# Consulta los precios desde este PC y sube los cambios a GitHub.
# Hace falta porque MediaMarkt y Wallapop bloquean (403) a los servidores de GitHub Actions.
# Lo lanza cada hora la tarea programada "CatalogoSwitch2-precios" (ver README, "Actualización desde tu PC").
#
# Trabaja en una copia aparte del repositorio (un "git worktree" en %LOCALAPPDATA%\CatalogoSwitch2\copia-precios),
# nunca en tu carpeta: así no puede pisar ni borrar lo que estés editando, aunque tarde varios minutos.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8  # para leer bien la salida de node (tildes, "·")
$raiz = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force (Join-Path $raiz '.cache') | Out-Null
$registro = Join-Path $raiz '.cache\actualizar-local.log'
$salida = Join-Path $raiz '.cache\ultima-consulta-local.log'
function Anotar([string]$texto) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $texto" | Add-Content -Path $registro -Encoding utf8 }

# Una sola ejecución a la vez. El cerrojo guarda el PID: si ese proceso ya no existe (se apagó el PC,
# se cortó la ejecución…), el cerrojo está huérfano y se ignora. Caduca igualmente a la hora.
$cerrojo = Join-Path $raiz '.cache\actualizar-local.lock'
if (Test-Path $cerrojo) {
    $pidPrevio = 0; [int]::TryParse((Get-Content $cerrojo -Raw).Trim(), [ref]$pidPrevio) | Out-Null
    $vivo = $pidPrevio -and (Get-Process -Id $pidPrevio -ErrorAction SilentlyContinue)
    if ($vivo -and (Get-Item $cerrojo).LastWriteTime -gt (Get-Date).AddHours(-1)) { Anotar 'Omitida: ya hay otra en marcha'; exit 0 }
}
Set-Content -Path $cerrojo -Value $PID

try {
    $copia = Join-Path $env:LOCALAPPDATA 'CatalogoSwitch2\copia-precios'
    git -C $raiz fetch --quiet origin 2>&1 | Out-Null
    if (-not (Test-Path (Join-Path $copia '.git'))) {
        git -C $raiz worktree prune 2>&1 | Out-Null
        New-Item -ItemType Directory -Force (Split-Path -Parent $copia) | Out-Null
        git -C $raiz worktree add --detach --force $copia origin/main 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) { Anotar 'Error al crear la copia de trabajo (git worktree add)'; exit 1 }
    }
    Set-Location $copia
    # La copia siempre parte de lo último publicado; .cache (sitemaps) se conserva entre ejecuciones
    git checkout --quiet --force --detach origin/main 2>&1 | Out-Null
    git clean -fdq -e .cache 2>&1 | Out-Null

    node scripts/update-prices.js *> $salida
    if ($LASTEXITCODE -ne 0) { Anotar "Error en update-prices.js (código $LASTEXITCODE): ver .cache\ultima-consulta-local.log"; exit 1 }
    $resumen = (Select-String -Path $salida -Pattern '^Nuevo:' | Select-Object -Last 1).Line

    # Como en GitHub Actions: solo se sube algo si cambian los juegos o los precios
    git diff --quiet -- src/data/games.json PRECIOS.md
    if ($LASTEXITCODE -eq 0) { Anotar "Sin cambios. $resumen"; exit 0 }

    git add src/data/games.json src/data/historial.json src/data/meta.json PRECIOS.md
    git commit --quiet -m "Precios actualizados desde el PC $(Get-Date -Format 'yyyy-MM-dd HH:mm')" 2>&1 | Out-Null
    git push --quiet origin HEAD:main 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        # Alguien subió algo mientras tanto (GitHub Actions o tú): se pone encima. En los trozos
        # en conflicto ganan los precios de esta consulta, que son los más recientes.
        git fetch --quiet origin 2>&1 | Out-Null
        git rebase --quiet -X theirs origin/main 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) {
            git rebase --abort 2>&1 | Out-Null
            Anotar 'Descartada: conflicto con otra actualización (se reintenta en la próxima hora)'
            exit 0
        }
        node -e "for (const f of ['src/data/games.json','src/data/historial.json']) JSON.parse(require('fs').readFileSync(f,'utf8'))" 2>&1 | Out-Null
        if ($LASTEXITCODE -ne 0) { Anotar 'Descartada: JSON inválido tras combinar con otra actualización'; exit 0 }
        git push --quiet origin HEAD:main 2>&1 | Out-Null
    }
    if ($LASTEXITCODE -eq 0) { Anotar "Subida. $resumen" } else { Anotar 'Error al subir a GitHub (git push)' }
}
finally {
    # Si el reloj de GitHub (reloj.yml) se ha cortado, se vuelve a lanzar (necesita gh con sesión iniciada)
    try {
        $activos = gh run list -R DavidGoRi/catalogo-switch-2 -w reloj.yml -L 10 --json status --jq '[.[] | select(.status != "completed")] | length' 2>$null
        if ($LASTEXITCODE -eq 0 -and "$activos".Trim() -eq '0') {
            gh workflow run reloj.yml -R DavidGoRi/catalogo-switch-2 --ref main 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) { Anotar 'Reloj de GitHub rearmado' }
        }
    } catch {}
    Set-Location $raiz
    Remove-Item -Path $cerrojo -ErrorAction SilentlyContinue
}
