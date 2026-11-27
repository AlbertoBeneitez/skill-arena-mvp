<#
Galactic Games · Copias locales en Windows (27-nov-2026)

Trae a este ordenador cada copia cifrada que GitHub guarda 30 días (workflow «Copia de la base de datos») y, si el
disco externo marcado está conectado, la copia también allí. Las copias siguen cifradas con age: este script no conoce
ni necesita la clave privada.

Conserva:
  diarias\    las 30 más recientes (se borran las más antiguas)
  mensuales\  la primera copia de cada mes, sin borrar nunca (hasta que se fije el plazo legal de conservación)

Uso:
  powershell -NoProfile -ExecutionPolicy Bypass -File copias-locales.ps1           normal
  powershell -NoProfile -ExecutionPolicy Bypass -File copias-locales.ps1 -Prueba   no descarga, copia ni borra nada:
                                                                                    dice qué haría y muestra un aviso
Requisito: GitHub CLI con la sesión iniciada (winget install GitHub.cli, después gh auth login).
Disco externo: crea en su raíz un archivo vacío llamado GALACTIC-COPIAS.txt. Así se reconoce aunque cambie de letra.
#>
[CmdletBinding()]
param(
  [switch]$Prueba,
  [string]$Repo = 'AlbertoBeneitez/skill-arena-mvp',
  [string]$Workflow = 'db-backup.yml',
  [string]$Carpeta = (Join-Path $env:USERPROFILE 'GalacticGames\Copias'),
  [string]$Marcador = 'GALACTIC-COPIAS.txt',
  [int]$Diarias = 30,
  [int]$HorasMaxSinCopia = 48,
  [int]$DiasMaxSinDisco = 7
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$patron = '^galactic-games-\d{8}-\d{4}\.dump\.age$'
$diariasDir = Join-Path $Carpeta 'diarias'
$mensualesDir = Join-Path $Carpeta 'mensuales'
$registro = Join-Path $Carpeta 'registro.log'
$bajadas = Join-Path $Carpeta 'descargadas.txt'
$huellas = Join-Path $Carpeta 'huellas.txt'
$ultimoDisco = Join-Path $Carpeta 'ultimo-disco.txt'
$avisos = New-Object System.Collections.Generic.List[string]
$etiqueta = ''
if ($Prueba) { $etiqueta = '[prueba] ' }

function Escribir([string]$texto) {
  $linea = '{0}  {1}{2}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $etiqueta, $texto
  Write-Host $linea
  Add-Content -Path $registro -Value $linea -Encoding UTF8
}

# Globo de notificación de Windows, sin módulos externos. Si no se puede mostrar, queda el registro.
function Avisar([string]$titulo, [string]$texto, [string]$tipo = 'Warning') {
  try {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $icono = New-Object System.Windows.Forms.NotifyIcon
    if ($tipo -eq 'Info') { $icono.Icon = [System.Drawing.SystemIcons]::Information } else { $icono.Icon = [System.Drawing.SystemIcons]::Warning }
    $icono.Visible = $true
    if ($texto.Length -gt 240) { $texto = $texto.Substring(0, 237) + '...' }
    $icono.ShowBalloonTip(15000, $titulo, $texto, [System.Windows.Forms.ToolTipIcon]::$tipo)
    Start-Sleep -Seconds 16
    $icono.Dispose()
  } catch { }
}

# Una copia válida empieza por la cabecera de age. Un archivo vacío o de otro tipo no se guarda como si fuera una copia.
function EsCopiaAge([string]$ruta) {
  $flujo = [System.IO.File]::OpenRead($ruta)
  try {
    $buf = New-Object byte[] 21
    $leidos = $flujo.Read($buf, 0, 21)
  } finally { $flujo.Close() }
  return ($leidos -eq 21 -and [System.Text.Encoding]::ASCII.GetString($buf) -eq 'age-encryption.org/v1')
}

function Huella([string]$ruta) { return (Get-FileHash -Algorithm SHA256 -Path $ruta).Hash }

function FechaDeCopia([string]$nombre) {
  return [datetime]::ParseExact($nombre.Substring(15, 13), 'yyyyMMdd-HHmm', [Globalization.CultureInfo]::InvariantCulture)
}

function CopiasEn([string]$dir) {
  if (-not (Test-Path $dir)) { return @() }
  return @(Get-ChildItem -Path $dir -File | Where-Object { $_.Name -match $patron } | Sort-Object Name)
}

try {
  foreach ($d in @($Carpeta, $diariasDir, $mensualesDir)) {
    if (-not (Test-Path $d)) { New-Item -ItemType Directory -Path $d | Out-Null }
  }
  Escribir 'inicio'

  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'No encuentro GitHub CLI (gh). Instálalo con: winget install GitHub.cli' }
  # Windows PowerShell 5.1 convierte en error cualquier salida de error redirigida si la preferencia es Stop.
  $ErrorActionPreference = 'Continue'
  & gh auth status --hostname github.com *> $null
  $sesion = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($sesion -ne 0) { throw 'GitHub CLI no tiene la sesión iniciada. Ejecuta: gh auth login' }

  # 1. Descargar las copias que GitHub aún conserva y que no estén ya aquí.
  $json = & gh run list -R $Repo --workflow $Workflow --status success --limit 60 --json databaseId,createdAt
  if ($LASTEXITCODE -ne 0) { throw "No puedo leer las ejecuciones de $Workflow en $Repo." }
  $todas = ($json -join "`n") | ConvertFrom-Json
  if ($null -eq $todas) { $todas = @() }
  $limite = (Get-Date).ToUniversalTime().AddDays(-29)
  $ejecuciones = @(@($todas) | Where-Object { ([datetime]$_.createdAt).ToUniversalTime() -gt $limite })
  $yaBajadas = @()
  if (Test-Path $bajadas) { $yaBajadas = @(Get-Content $bajadas) }

  foreach ($e in $ejecuciones) {
    $id = [string]$e.databaseId
    if ($yaBajadas -contains $id) { continue }
    if ($Prueba) { Escribir "descargaría la copia de la ejecución $id ($($e.createdAt))"; continue }
    $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('gg-copia-' + $id)
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    & gh run download $id -R $Repo -n ('galactic-games-db-' + $id) -D $tmp
    if ($LASTEXITCODE -ne 0) { $avisos.Add("No se pudo descargar la copia de la ejecución $id."); continue }
    $ficheros = @(Get-ChildItem -Path $tmp -Recurse -File | Where-Object { $_.Name -match $patron })
    if ($ficheros.Count -ne 1) {
      $avisos.Add("La ejecución $id no trae exactamente una copia .dump.age.")
    } elseif (-not (EsCopiaAge $ficheros[0].FullName)) {
      $avisos.Add("La copia $($ficheros[0].Name) no tiene formato age: no se guarda.")
    } else {
      $destino = Join-Path $diariasDir $ficheros[0].Name
      Move-Item -Path $ficheros[0].FullName -Destination $destino -Force
      Add-Content -Path $huellas -Value ('{0};{1}' -f $ficheros[0].Name, (Huella $destino)) -Encoding UTF8
      Add-Content -Path $bajadas -Value $id -Encoding UTF8
      Escribir "descargada $($ficheros[0].Name) ($([math]::Round((Get-Item $destino).Length / 1MB, 2)) MB)"
    }
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }

  # 2. Guardar la primera copia de cada mes (no se borra nunca desde este script).
  $diarias = @(CopiasEn $diariasDir)
  foreach ($grupo in ($diarias | Group-Object { $_.Name.Substring(15, 6) })) {
    if (@(Get-ChildItem -Path $mensualesDir -File -Filter ('galactic-games-' + $grupo.Name + '*.dump.age')).Count -gt 0) { continue }
    $primera = @($grupo.Group | Sort-Object Name)[0]
    if ($Prueba) { Escribir "guardaría $($primera.Name) como copia mensual"; continue }
    Copy-Item -Path $primera.FullName -Destination (Join-Path $mensualesDir $primera.Name)
    Escribir "copia mensual $($primera.Name)"
  }

  # 3. Rotación: solo las diarias más recientes se quedan. Las mensuales ya están guardadas aparte.
  foreach ($vieja in @($diarias | Sort-Object Name -Descending | Select-Object -Skip $Diarias)) {
    if ($Prueba) { Escribir "borraría la diaria antigua $($vieja.Name)"; continue }
    Remove-Item -Path $vieja.FullName -Force
    Escribir "borrada diaria antigua $($vieja.Name)"
  }

  # 4. ¿Llegan copias nuevas? Si la más reciente es antigua, la copia de GitHub está fallando.
  $diarias = @(CopiasEn $diariasDir)
  if ($diarias.Count -eq 0) {
    if (-not $Prueba) { $avisos.Add('No hay ninguna copia en el ordenador.') }
  } else {
    $reciente = FechaDeCopia $diarias[-1].Name
    $horas = ((Get-Date).ToUniversalTime() - $reciente).TotalHours
    if ($horas -gt $HorasMaxSinCopia) {
      $avisos.Add("La copia más reciente tiene $([math]::Floor($horas)) horas. Revisa GitHub › Actions › Copia de la base de datos.")
    }
  }

  # 5. Disco externo: se reconoce por el archivo marcador en su raíz, no por la letra.
  $sistema = $env:SystemDrive.TrimEnd(':')
  $disco = $null
  foreach ($unidad in @(Get-PSDrive -PSProvider FileSystem)) {
    if ($unidad.Name -eq $sistema -or -not $unidad.Root) { continue }
    if (Test-Path -Path (Join-Path $unidad.Root $Marcador) -ErrorAction SilentlyContinue) { $disco = $unidad; break }
  }

  if ($null -ne $disco) {
    $raiz = Join-Path $disco.Root 'GalacticGames\Copias'
    $copiadas = 0
    foreach ($sub in @('diarias', 'mensuales')) {
      $origen = Join-Path $Carpeta $sub
      $destinoDir = Join-Path $raiz $sub
      if (-not $Prueba -and -not (Test-Path $destinoDir)) { New-Item -ItemType Directory -Path $destinoDir -Force | Out-Null }
      foreach ($f in @(CopiasEn $origen)) {
        $destino = Join-Path $destinoDir $f.Name
        if ((Test-Path $destino) -and (Get-Item $destino).Length -eq $f.Length) { continue }
        if ($Prueba) { Escribir "copiaría $sub\$($f.Name) al disco $($disco.Root)"; continue }
        Copy-Item -Path $f.FullName -Destination $destino -Force
        if ((Huella $destino) -ne (Huella $f.FullName)) {
          Remove-Item $destino -Force
          $avisos.Add("La copia $($f.Name) llegó dañada al disco externo y se ha retirado. Prueba con otro disco o cable.")
        } else { $copiadas++ }
      }
      # Las diarias del disco siguen la misma rotación que las del ordenador. Las mensuales del disco nunca se borran.
      if ($sub -eq 'diarias') {
        $locales = @(@(CopiasEn $origen) | ForEach-Object { $_.Name })
        foreach ($f in @(CopiasEn $destinoDir)) {
          if ($locales -contains $f.Name) { continue }
          if ($Prueba) { Escribir "borraría del disco la diaria antigua $($f.Name)"; continue }
          Remove-Item $f.FullName -Force
        }
      }
    }
    if (-not $Prueba) { Set-Content -Path $ultimoDisco -Value ((Get-Date).ToString('o')) -Encoding UTF8 }
    Escribir "disco externo $($disco.Root): $copiadas archivos nuevos"
    if ($copiadas -gt 0 -and $avisos.Count -eq 0) {
      Avisar 'Galactic Games · Copias' "Copia en el disco externo terminada ($copiadas archivos). Ya puedes desconectarlo." 'Info'
    }
  } else {
    $dias = [double]::PositiveInfinity
    if (Test-Path $ultimoDisco) {
      $dias = ((Get-Date) - [datetime]::Parse((Get-Content $ultimoDisco -TotalCount 1), $null, [Globalization.DateTimeStyles]::RoundtripKind)).TotalDays
    }
    if ($dias -gt $DiasMaxSinDisco) {
      $avisos.Add("Hace más de $DiasMaxSinDisco días que no se copia al disco externo. Conéctalo; la copia se hace sola.")
    }
  }
} catch {
  $avisos.Add("ERROR: $($_.Exception.Message)")
}

foreach ($a in $avisos) { Escribir "AVISO: $a" }
if ($avisos.Count -gt 0) {
  Avisar 'Galactic Games · Copias: revisar' (($avisos -join ' ') + ' (detalle en registro.log)')
  exit 1
}
Escribir 'fin sin avisos'
if ($Prueba) { Avisar 'Galactic Games · Copias' 'Prueba terminada sin avisos. Los avisos aparecerán así.' 'Info' }
exit 0
