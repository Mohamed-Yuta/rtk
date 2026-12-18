param(
  [ValidateSet('go', 'dev-client')]
  [string]$modeDemarrage = 'dev-client'
)

$ErrorActionPreference = 'Stop'

$outilAdb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
$portMetro = '8081'

if (-not (Test-Path $outilAdb)) {
  throw "adb introuvable. Verifie l'installation d'Android SDK dans $env:LOCALAPPDATA\Android\Sdk."
}

Set-Location $PSScriptRoot

try {
  & $outilAdb reverse "tcp:$portMetro" "tcp:$portMetro" | Out-Null
} catch {
  Write-Warning 'adb reverse a echoue, mais Expo peut encore demarrer en LAN.'
}

$argumentsExpo = @('start', '--lan', '--android', '--port', $portMetro)
if ($modeDemarrage -eq 'go') {
  $argumentsExpo += '--go'
}
else {
  $argumentsExpo += '--dev-client'
}

& npx expo @argumentsExpo
