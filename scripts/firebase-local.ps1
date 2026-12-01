[CmdletBinding()]
param(
    [ValidateSet('Check', 'Start', 'Snapshot', 'Verify', 'RefreshHost')]
    [string]$Action = 'Check',
    [string]$SnapshotPath,
    [string]$Node20Path
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$projectRoot = Split-Path $PSScriptRoot -Parent
$dataRoot = Join-Path $projectRoot '.local\firebase\amira-db680'
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Assert-Local($Condition, [string]$Message) { if (-not $Condition) { throw $Message } }
function Read-Json([string]$Path) { Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json }
function New-ExportPath([string]$Kind) {
    $name = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ') + '-' + $Kind + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
    $result = Join-Path $dataRoot $name
    Assert-Local (-not (Test-Path -LiteralPath $result)) 'Export target already exists; refusing overwrite.'
    return $result
}
function Get-WifiAddress {
    $adapters = @(Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' -and ($_.NdisPhysicalMedium -eq 9 -or $_.PhysicalMediaType -match '802.11|Wireless') })
    $addresses = @($adapters | ForEach-Object {
        $index = $_.ifIndex
        if (@(Get-NetRoute -InterfaceIndex $index -AddressFamily IPv4 -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue).Count -gt 0) {
            Get-NetIPAddress -InterfaceIndex $index -AddressFamily IPv4 | Where-Object { $_.AddressState -eq 'Preferred' -and $_.IPAddress -notmatch '^(127\.|169\.254\.)' }
        }
    })
    Assert-Local ($addresses.Count -eq 1) 'Expected exactly one active Wi-Fi IPv4 with a default route. Resolve network ambiguity first.'
    return $addresses[0].IPAddress
}
function Read-EnvValue([string]$Text, [string]$Name) {
    $matchesFound = [regex]::Matches($Text, '(?m)^\s*' + [regex]::Escape($Name) + '\s*=\s*([^\r\n]*)')
    Assert-Local ($matchesFound.Count -eq 1) "Expected exactly one $Name setting."
    return $matchesFound[0].Groups[1].Value.Trim().Trim('"', "'")
}
function Check-Config {
    $config = Read-Json (Join-Path $projectRoot 'firebase.json')
    Assert-Local ((Read-Json (Join-Path $projectRoot '.firebaserc')).projects.default -eq 'amira-db680') 'Unexpected Firebase project alias.'
    Assert-Local ($config.functions.runtime -eq 'nodejs20' -and $config.functions.source -eq 'functions') 'Unexpected Functions configuration.'
    Assert-Local ((Read-Json (Join-Path $projectRoot 'functions\package.json')).engines.node -eq '20') 'Functions must remain on Node 20.'
    Assert-Local ($config.emulators.singleProjectMode -eq $true) 'singleProjectMode must be enabled.'
    foreach ($entry in @{auth=9099;firestore=8080;functions=5001;storage=9199}.GetEnumerator()) {
        $service = $config.emulators.($entry.Key)
        Assert-Local ($service.port -eq $entry.Value -and $service.host -eq '0.0.0.0') "Unexpected $($entry.Key) emulator endpoint."
    }
    foreach ($entry in @{ui=4001;hub=4400;logging=4500}.GetEnumerator()) {
        $service = $config.emulators.($entry.Key)
        Assert-Local ($service.port -eq $entry.Value -and $service.host -eq '127.0.0.1') "Unexpected $($entry.Key) endpoint."
    }
    Assert-Local ($config.emulators.ui.enabled -eq $true) 'Emulator UI must be enabled.'
    foreach ($file in @($config.firestore.rules, $config.firestore.indexes, $config.storage.rules)) {
        Assert-Local (Test-Path -LiteralPath (Join-Path $projectRoot $file)) 'Missing local rules/index configuration.'
    }
    $envPath = Join-Path $projectRoot '.env'
    $text = [IO.File]::ReadAllText($envPath)
    Assert-Local ((Read-EnvValue $text 'EXPO_PUBLIC_USE_FIREBASE_EMULATORS') -eq 'true') 'Local emulator mode must be true.'
    Assert-Local ((Read-EnvValue $text 'EXPO_PUBLIC_FIREBASE_PROJECT_ID') -eq 'amira-db680') 'App and emulator projects must match.'
    $null = Read-EnvValue $text 'EXPO_PUBLIC_FIREBASE_EMULATOR_HOST'
    foreach ($override in @('.env.local','.env.development','.env.development.local')) {
        $file = Join-Path $projectRoot $override
        if (Test-Path -LiteralPath $file) {
            Assert-Local (-not ([IO.File]::ReadAllText($file) -match '(?m)^\s*EXPO_PUBLIC_(USE_FIREBASE_EMULATORS|FIREBASE_PROJECT_ID|FIREBASE_EMULATOR_HOST)\s*=')) "Remove conflicting routing overrides from $override first."
        }
    }
    foreach ($key in @('EXPO_PUBLIC_USE_FIREBASE_EMULATORS','EXPO_PUBLIC_FIREBASE_PROJECT_ID','EXPO_PUBLIC_FIREBASE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST','FIRESTORE_EMULATOR_HOST','FIREBASE_STORAGE_EMULATOR_HOST','FIREBASE_EMULATOR_HUB','GCLOUD_PROJECT','GOOGLE_CLOUD_PROJECT','NODE_OPTIONS','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY')) {
        Assert-Local (-not [Environment]::GetEnvironmentVariable($key, 'Process')) "Unset inherited $key before using this launcher."
    }
    return $text
}
function Set-WifiHost([string]$Text, [string]$Address) {
    $pattern = '(?m)^(\s*EXPO_PUBLIC_FIREBASE_EMULATOR_HOST\s*=)[^\r\n]*'
    $updated = [regex]::Replace($Text, $pattern, { param($m) $m.Groups[1].Value + $Address })
    if ($updated -ne $Text) { [IO.File]::WriteAllText((Join-Path $projectRoot '.env'), $updated, $utf8) }
    Write-Host "Local emulator host: $Address"
}
function Verify-Snapshot([string]$Directory) {
    & $script:node20 (Join-Path $PSScriptRoot 'firebase-snapshot.cjs') verify $Directory
    Assert-Local ($LASTEXITCODE -eq 0) 'Snapshot was not verified. It will not be imported.'
}
function Check-Running {
    $locatorPath = Join-Path ([IO.Path]::GetTempPath()) 'hub-amira-db680.json'
    $locator = Read-Json $locatorPath
    Assert-Local ($locator.origins -contains 'http://127.0.0.1:4400') 'Unexpected hub locator.'
    $hub = Invoke-RestMethod -Uri 'http://127.0.0.1:4400/' -TimeoutSec 5
    Assert-Local ($hub.pid -eq $locator.pid) 'Hub process does not match project locator.'
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($hub.pid)"
    Assert-Local ($process.CommandLine -match '--project\s+amira-db680' -and $process.CommandLine -match 'emulators:start') 'Hub is not the expected project session.'
    $mapping = Invoke-RestMethod -Uri 'http://127.0.0.1:4400/emulators' -TimeoutSec 5
    foreach ($entry in @{auth=9099;firestore=8080;functions=5001;storage=9199}.GetEnumerator()) {
        $service = $mapping.($entry.Key)
        Assert-Local ($service.port -eq $entry.Value -and $service.host -in @('0.0.0.0','127.0.0.1','localhost')) "Unexpected running $($entry.Key) endpoint."
        $client = New-Object Net.Sockets.TcpClient
        try { $client.Connect('127.0.0.1', $entry.Value) } finally { $client.Dispose() }
    }
}

Push-Location $projectRoot
try {
    if (-not $Node20Path) {
        $candidates = @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'nvm\v20.*\node.exe') -ErrorAction SilentlyContinue | Sort-Object FullName -Descending)
        Assert-Local ($candidates.Count -gt 0) 'Node 20 is required. Supply -Node20Path; do not switch the global Expo runtime.'
        $Node20Path = $candidates[0].FullName
    }
    $script:node20 = (Resolve-Path -LiteralPath $Node20Path).Path
    $version = & $script:node20 --version
    Assert-Local ($version -match '^v20\.') 'Selected executable is not Node 20.'
    if (-not (Test-Path -LiteralPath $dataRoot)) { $null = New-Item -ItemType Directory -Path $dataRoot }
    if ($Action -eq 'Verify') {
        Assert-Local ([bool]$SnapshotPath) 'Supply -SnapshotPath for Verify.'
        Verify-Snapshot $SnapshotPath
        return
    }
    $envText = Check-Config
    $wifi = Get-WifiAddress
    if ($Action -eq 'RefreshHost') { Set-WifiHost $envText $wifi; return }
    if ($Action -eq 'Snapshot') {
        Check-Running
        $target = New-ExportPath 'backup'
        $body = @{path=$target; initiatedBy='amira-local-tooling'; targets=@('auth','firestore','storage')} | ConvertTo-Json -Compress
        $requestStarted = [DateTime]::UtcNow
        try {
            $null = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:4400/_admin/export' -ContentType 'application/json' -Body $body -TimeoutSec 120
        } catch {
            # Recover only a confirmed final-rename failure for THIS request, never a timeout.
            $details = $_.ErrorDetails.Message
            try { $failure = ($details | ConvertFrom-Json).message } catch { throw 'Export failed without a recognized rename response; no fallback attempted.' }
            $rename = [regex]::Match([string]$failure, "^EPERM: operation not permitted, rename '([^']+)' -> '([^']+)'$")
            Assert-Local ($rename.Success) 'Export failed outside final rename; no fallback attempted.'
            $source = [IO.Path]::GetFullPath($rename.Groups[1].Value)
            $reportedTarget = [IO.Path]::GetFullPath($rename.Groups[2].Value)
            Assert-Local ($reportedTarget -eq $target) 'Rename failure destination does not match this export request.'
            Assert-Local (-not (Test-Path -LiteralPath $target)) 'Destination already exists; refusing recovery overwrite.'
            $manifest = Get-Item -LiteralPath (Join-Path $source 'firebase-export-metadata.json')
            Assert-Local ($manifest.LastWriteTimeUtc -ge $requestStarted) 'Temporary export predates this request; refusing stale recovery.'
            Check-Running
            Write-Host 'Firebase final rename failed. Copying and verifying the completed temporary export; preserving its source.'
            & $script:node20 (Join-Path $PSScriptRoot 'firebase-snapshot.cjs') recover $source $target
            Assert-Local ($LASTEXITCODE -eq 0) 'Recovery copy failed validation. No data was removed; keep emulators running.'
        }
        Verify-Snapshot $target
        Write-Host "Backup verified: $target"
        return
    }
    if ($SnapshotPath) { $null = Verify-Snapshot $SnapshotPath; $import = (Resolve-Path -LiteralPath $SnapshotPath).Path }
    else {
        $import = & $script:node20 (Join-Path $PSScriptRoot 'firebase-snapshot.cjs') latest
        Assert-Local ($LASTEXITCODE -eq 0) 'Incomplete or changed snapshot found. Inspect it; select a verified earlier snapshot explicitly with -SnapshotPath. Nothing was deleted.'
    }
    $listeners = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in @(9099,8080,5001,9199,4001,4400,4500,9150,9299,9499) })
    Assert-Local ($listeners.Count -eq 0) 'A required emulator port is occupied. No process will be killed.'
    $firebaseCommand = (Get-Command firebase.cmd -ErrorAction Stop).Source
    $cli = Join-Path (Split-Path $firebaseCommand -Parent) 'node_modules\firebase-tools\lib\bin\firebase.js'
    Assert-Local (Test-Path -LiteralPath $cli) 'Could not locate installed Firebase CLI. No automatic download is allowed.'
    Assert-Local (Test-Path -LiteralPath (Join-Path $projectRoot 'functions\.secret.local')) 'Local Functions secret overrides are required; cloud secret fallback is forbidden.'
    Assert-Local (Test-Path -LiteralPath (Join-Path $projectRoot 'functions\.env.local')) 'Local Functions parameter overrides are required.'
    Write-Host "Configuration checked. Functions runtime: $version. Expo runtime remains unchanged."
    if ($import) { Write-Host "Verified import: $import" } else { Write-Host 'No snapshot exists: first start will omit --import.' }
    if ($Action -eq 'Check') { Write-Host "Wi-Fi: $wifi. Check did not update .env or start emulators."; return }
    Set-WifiHost $envText $wifi
    $export = New-ExportPath 'exit'
    $runDirectory = Join-Path $projectRoot ('.local\firebase-runs\' + (Split-Path $export -Leaf))
    $null = New-Item -ItemType Directory -Path $runDirectory
    $arguments = @($cli,'emulators:start','--project','amira-db680','--only','auth,firestore,functions,storage','--config',(Join-Path $projectRoot 'firebase.json'),'--export-on-exit',$export)
    if ($import) { $arguments += @('--import', $import) }
    $saved = @{}
    $settings = @{
        PATH=((Split-Path $script:node20 -Parent) + ';' + $env:PATH)
        NODE_OPTIONS=('--require="' + (Join-Path $PSScriptRoot 'firebase-local-network.cjs').Replace('\','/') + '"')
        FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9099'; FIRESTORE_EMULATOR_HOST='127.0.0.1:8080'
        FIREBASE_STORAGE_EMULATOR_HOST='127.0.0.1:9199'; GCLOUD_PROJECT='amira-db680'; GOOGLE_CLOUD_PROJECT='amira-db680'
        FIREBASE_CLI_DISABLE_TELEMETRY='1'; CI='true'; NO_UPDATE_NOTIFIER='1'
        FIREBASE_DEBUG_PATH=(Join-Path $runDirectory 'firebase-debug.log')
        XDG_CONFIG_HOME=(Join-Path $projectRoot '.local\firebase-cli-config')
        METADATA_SERVER_DETECTION='none'
    }
    try {
        foreach ($key in $settings.Keys) { $saved[$key] = [Environment]::GetEnvironmentVariable($key,'Process'); [Environment]::SetEnvironmentVariable($key,$settings[$key],'Process') }
        Write-Host "Exit export (new directory): $export"
        Write-Host 'Wait for all four services to be ready. Run Snapshot in a second terminal before Ctrl+C once; wait for Export complete.'
        Push-Location $runDirectory
        try { & $script:node20 @arguments } finally { Pop-Location }
        if (Test-Path -LiteralPath $export) { Verify-Snapshot $export }
        else { throw 'No shutdown snapshot was written. Preserve the session backup; do not assume data persisted.' }
    } finally {
        foreach ($key in $saved.Keys) { [Environment]::SetEnvironmentVariable($key,$saved[$key],'Process') }
    }
} finally { Pop-Location }
