<#
Galactic Games · Instala (o quita) la tarea programada de las copias locales (27-nov-2026)

Crea la tarea «Galactic Games - Copias locales», que ejecuta copias-locales.ps1 cada día a la hora indicada y cada vez
que inicias sesión. Si el ordenador estaba apagado a esa hora, se ejecuta en cuanto se enciende.

Uso (en PowerShell, dentro de la carpeta donde están los dos scripts):
  powershell -NoProfile -ExecutionPolicy Bypass -File instalar-copias-locales.ps1             instalar (10:00)
  powershell -NoProfile -ExecutionPolicy Bypass -File instalar-copias-locales.ps1 -Hora 21:30  otra hora
  powershell -NoProfile -ExecutionPolicy Bypass -File instalar-copias-locales.ps1 -Quitar      quitar la tarea
Si Windows responde «Acceso denegado», abre PowerShell como administrador y repite la orden.
#>
param(
  [string]$Hora = '10:00',
  [switch]$Quitar
)
$ErrorActionPreference = 'Stop'
$nombre = 'Galactic Games - Copias locales'
$usuario = "$env:USERDOMAIN\$env:USERNAME"

if ($Quitar) {
  Unregister-ScheduledTask -TaskName $nombre -Confirm:$false
  Write-Host "Tarea «$nombre» eliminada. Las copias ya guardadas no se tocan."
  return
}

$script = Join-Path $PSScriptRoot 'copias-locales.ps1'
if (-not (Test-Path $script)) { throw "No encuentro $script. Deja los dos scripts en la misma carpeta." }

$accion = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{0}"' -f $script)
$alIniciar = New-ScheduledTaskTrigger -AtLogOn -User $usuario
$alIniciar.Delay = 'PT3M'   # espera 3 minutos a que haya conexión
$disparadores = @((New-ScheduledTaskTrigger -Daily -At $Hora), $alIniciar)
$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
# Interactiva y sin privilegios: usa tu sesión de GitHub CLI y puede mostrarte los avisos en pantalla.
$principal = New-ScheduledTaskPrincipal -UserId $usuario -LogonType Interactive -RunLevel Limited

Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger $disparadores -Settings $ajustes -Principal $principal `
  -Description 'Descarga las copias cifradas de la base de Galactic Games al ordenador y al disco externo.' -Force | Out-Null
Write-Host "Tarea «$nombre» instalada: cada día a las $Hora y al iniciar sesión."
Write-Host "Para probarla ahora: Start-ScheduledTask -TaskName '$nombre'"
