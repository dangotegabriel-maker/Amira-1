<#
Puts Amira's backend on the real Firebase project (amira-db680, Blaze plan)
and switches the app between the real server and the local test server.

  .\scripts\firebase-deploy.ps1 Check        # is everything ready to deploy?
  .\scripts\firebase-deploy.ps1 Deploy       # rules, indexes, Storage rules and Functions
  .\scripts\firebase-deploy.ps1 SetSecret -Name AGORA_APP_CERTIFICATE
  .\scripts\firebase-deploy.ps1 SetSecret -Name PAYSTACK_SECRET_KEY
  .\scripts\firebase-deploy.ps1 SetAgoraAppId -Value <32-character App ID>
  .\scripts\firebase-deploy.ps1 UseLive      # the app talks to the real server
  .\scripts\firebase-deploy.ps1 UseLocal     # the app talks to the emulators on this PC

Secrets are typed in at a hidden prompt and go straight to Google Secret
Manager. They are never written to this folder or to git.
#>
[CmdletBinding()]
param(
    [ValidateSet('Check', 'Deploy', 'SetSecret', 'SetAgoraAppId', 'UseLive', 'UseLocal')]
    [string]$Action = 'Check',
    [ValidateSet('AGORA_APP_CERTIFICATE', 'PAYSTACK_SECRET_KEY')]
    [string]$Name,
    [string]$Value,
    [string]$Node22Path
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$project = 'amira-db680'
$projectRoot = Split-Path $PSScriptRoot -Parent
$utf8 = New-Object System.Text.UTF8Encoding($false)
$secrets = @('AGORA_APP_CERTIFICATE', 'PAYSTACK_SECRET_KEY')
# Functions treat this value as "not set up yet" and answer "temporarily unavailable".
$placeholder = 'not-configured'

function Fail([string]$Message) { throw $Message }

function Get-Node22 {
    if ($Node22Path) { $path = $Node22Path }
    else {
        $candidates = @(Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'nvm\v22.*\node.exe') -ErrorAction SilentlyContinue | Sort-Object FullName -Descending)
        if ($candidates.Count -gt 0) { $path = $candidates[0].FullName }
        else { $path = (Get-Command node -ErrorAction Stop).Source }
    }
    $version = & $path --version
    if ($version -notmatch '^v22\.') { Fail "Functions need Node 22, found $version. Supply -Node22Path." }
    return (Resolve-Path -LiteralPath $path).Path
}

function Invoke-Firebase {
    param([string[]]$Arguments, [switch]$Quiet)
    $command = Get-Command firebase.cmd -ErrorAction SilentlyContinue
    if (-not $command) { Fail 'The Firebase CLI is not installed. Run: npm install -g firebase-tools' }
    $cli = Join-Path (Split-Path $command.Source -Parent) 'node_modules\firebase-tools\lib\bin\firebase.js'
    # PowerShell 5.1 turns redirected CLI progress text into errors; rely on the exit code instead.
    $ErrorActionPreference = 'Continue'
    $saved = $env:PATH
    try {
        $env:PATH = (Split-Path $script:node22 -Parent) + ';' + $env:PATH
        if ($Quiet) { $output = & $script:node22 $cli @Arguments 2>&1; return @{ Code = $LASTEXITCODE; Output = ($output | Out-String) } }
        # Out-Host keeps the CLI's output out of this function's return value.
        & $script:node22 $cli @Arguments | Out-Host
        return @{ Code = $LASTEXITCODE; Output = '' }
    } finally { $env:PATH = $saved }
}

function Assert-NoEmulatorEnv {
    foreach ($key in @('FIREBASE_AUTH_EMULATOR_HOST', 'FIRESTORE_EMULATOR_HOST', 'FIREBASE_STORAGE_EMULATOR_HOST', 'FUNCTIONS_EMULATOR')) {
        if ([Environment]::GetEnvironmentVariable($key, 'Process')) { Fail "Close this window and open a new one: $key is set from the local test server." }
    }
}

function Assert-SignedIn {
    $result = Invoke-Firebase -Quiet @('projects:list', '--json')
    if ($result.Code -ne 0 -or $result.Output -notmatch $project) {
        Fail "Sign in to Firebase first with the Google account that owns $project. Run: firebase login"
    }
}

function Test-Secret([string]$SecretName) {
    $result = Invoke-Firebase -Quiet @('functions:secrets:access', $SecretName, '--project', $project)
    return $result.Code -eq 0
}

function Set-SecretValue([string]$SecretName, [string]$SecretValue) {
    $file = [IO.Path]::GetTempFileName()
    try {
        [IO.File]::WriteAllText($file, $SecretValue, $utf8)
        $result = Invoke-Firebase @('functions:secrets:set', $SecretName, '--project', $project, '--data-file', $file, '--force', '--non-interactive')
        if ($result.Code -ne 0) { Fail "Could not save $SecretName." }
    } finally { Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue }
}

function Set-EnvValue([string]$Path, [string]$Key, [string]$NewValue) {
    $text = if (Test-Path -LiteralPath $Path) { [IO.File]::ReadAllText($Path) } else { '' }
    $pattern = '(?m)^\s*' + [regex]::Escape($Key) + '\s*=[^\r\n]*'
    if ([regex]::IsMatch($text, $pattern)) { $text = [regex]::Replace($text, $pattern, "$Key=$NewValue") }
    else { if ($text -and -not $text.EndsWith("`n")) { $text += "`r`n" }; $text += "$Key=$NewValue`r`n" }
    [IO.File]::WriteAllText($Path, $text, $utf8)
}

Push-Location $projectRoot
try {
    $script:node22 = Get-Node22
    switch ($Action) {
        'UseLive' {
            Set-EnvValue (Join-Path $projectRoot '.env') 'EXPO_PUBLIC_USE_FIREBASE_EMULATORS' 'false'
            Set-EnvValue (Join-Path $projectRoot '.env') 'EXPO_PUBLIC_FIREBASE_PROJECT_ID' $project
            Set-EnvValue (Join-Path $projectRoot '.env') 'EXPO_PUBLIC_ENABLE_MEDIA_UPLOADS' 'true'
            Write-Host 'The app now uses the real Firebase server. Restart Expo with: npx expo start --clear'
            Write-Host 'Accounts made on the local test server do not exist there. Sign up again on each phone.'
            return
        }
        'UseLocal' {
            Set-EnvValue (Join-Path $projectRoot '.env') 'EXPO_PUBLIC_USE_FIREBASE_EMULATORS' 'true'
            Write-Host 'The app now uses the local test server. Start it, then restart Expo with: npx expo start --clear'
            return
        }
        'SetAgoraAppId' {
            if ($Value -notmatch '^[0-9a-fA-F]{32}$') { Fail 'An Agora App ID is 32 letters and numbers, from console.agora.io > Projects.' }
            Set-EnvValue (Join-Path $projectRoot "functions\.env.$project") 'AGORA_APP_ID' $Value
            Set-EnvValue (Join-Path $projectRoot '.env') 'EXPO_PUBLIC_AGORA_APP_ID' $Value
            Write-Host 'Saved. Run Deploy so the server picks it up, then restart Expo.'
            return
        }
        'SetSecret' {
            if (-not $Name) { Fail 'Add -Name AGORA_APP_CERTIFICATE or -Name PAYSTACK_SECRET_KEY.' }
            Assert-SignedIn
            $secure = Read-Host "Paste $Name (it stays hidden)" -AsSecureString
            $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)).Trim()
            if ($Name -eq 'AGORA_APP_CERTIFICATE' -and $plain -notmatch '^[0-9a-fA-F]{32}$') { Fail 'An Agora certificate is 32 letters and numbers.' }
            if ($Name -eq 'PAYSTACK_SECRET_KEY' -and $plain -notmatch '^sk_(test|live)_') { Fail 'A Paystack secret key starts with sk_test_ or sk_live_.' }
            Set-SecretValue $Name $plain
            Write-Host "$Name saved. Run Deploy so the server picks it up."
            return
        }
    }

    Assert-NoEmulatorEnv
    Write-Host "Checking Firebase sign-in for $project..."
    Assert-SignedIn
    $missing = @($secrets | Where-Object { -not (Test-Secret $_) })
    foreach ($secret in $secrets) {
        $state = if ($missing -contains $secret) { 'not set (will be marked not-configured)' } else { 'set' }
        Write-Host ("  {0}: {1}" -f $secret, $state)
    }
    if ($Action -eq 'Check') { Write-Host 'Ready. Run Deploy next.'; return }

    foreach ($secret in $missing) { Set-SecretValue $secret $placeholder }
    # The CLI stops in non-interactive mode unless every parameter has a value.
    $paramsFile = Join-Path $projectRoot "functions\.env.$project"
    if (-not (Test-Path -LiteralPath $paramsFile) -or -not ([IO.File]::ReadAllText($paramsFile) -match '(?m)^\s*AGORA_APP_ID\s*=')) { Set-EnvValue $paramsFile 'AGORA_APP_ID' '' }

    Write-Host 'Installing backend packages and running backend tests...'
    Push-Location (Join-Path $projectRoot 'functions')
    try {
        $env:PATH = (Split-Path $script:node22 -Parent) + ';' + $env:PATH
        & npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { Fail 'npm ci failed in functions.' }
        & npm test --silent
        if ($LASTEXITCODE -ne 0) { Fail 'Backend tests failed. Nothing was deployed.' }
    } finally { Pop-Location }

    foreach ($part in @('firestore', 'storage', 'functions')) {
        Write-Host "Deploying $part..."
        # --force: the follow and block triggers retry on failure, which the CLI otherwise asks about.
        $result = Invoke-Firebase @('deploy', '--only', $part, '--project', $project, '--non-interactive', '--force')
        if ($result.Code -ne 0) {
            if ($part -eq 'firestore') { Fail "Firestore deploy failed. If the project has no database yet, open https://console.firebase.google.com/project/$project/firestore and click Create database, then run Deploy again." }
            if ($part -eq 'storage') { Fail "Storage deploy failed. If Storage is not set up yet, open https://console.firebase.google.com/project/$project/storage and click Get started, then run Deploy again." }
            Fail 'Functions deploy failed. The messages above say why. Running Deploy again is safe.'
        }
    }
    Write-Host 'Done. Run UseLive to point the app at the real server.'
} finally { Pop-Location }
