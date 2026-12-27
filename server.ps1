param(
    [int]$Port = 18420
)

$ErrorActionPreference = 'Stop'

# Resolve paths relative to this script
$RootDir = [System.IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\', '/')
$DataDir = Join-Path $RootDir 'data'
$BackupsDir = Join-Path $DataDir 'backups'
$DataFile = Join-Path $DataDir 'clinic-data.json'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

# Ensure data directories exist
if (-not (Test-Path -LiteralPath $DataDir)) {
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}
if (-not (Test-Path -LiteralPath $BackupsDir)) {
    New-Item -ItemType Directory -Path $BackupsDir -Force | Out-Null
}

# JSON serializer for validation and response encoding (handles large payloads like logos)
$HasWebExt = $false
try {
    Add-Type -AssemblyName System.Web.Extensions -ErrorAction Stop
    $HasWebExt = $true
} catch {
    $HasWebExt = $false
}

function Test-ValidJsonObject {
    param([string]$Text)
    if ([string]::IsNullOrWhiteSpace($Text)) { return $false }
    $trimmed = $Text.Trim()
    if (-not ($trimmed.StartsWith('{') -and $trimmed.EndsWith('}'))) { return $false }
    try {
        if ($HasWebExt) {
            $ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
            $ser.MaxJsonLength = [int]::MaxValue
            $ser.RecursionLimit = 100
            $null = $ser.DeserializeObject($trimmed)
            return $true
        } else {
            $null = $trimmed | ConvertFrom-Json
            return $true
        }
    } catch {
        return $false
    }
}

function ConvertTo-SafeJson {
    param($Object)
    # Use native ConvertTo-Json for small API responses to avoid PSObject circular refs in JavaScriptSerializer
    return ($Object | ConvertTo-Json -Depth 10 -Compress)
}

function Read-Utf8File {
    param([string]$Path)
    return [System.IO.File]::ReadAllText($Path, [System.Text.Encoding]::UTF8)
}

function Write-AtomicUtf8File {
    param(
        [string]$Path,
        [string]$Content
    )
    $dir = [System.IO.Path]::GetDirectoryName($Path)
    if (-not (Test-Path -LiteralPath $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
    $tmpPath = "$Path.tmp"
    [System.IO.File]::WriteAllText($tmpPath, $Content, $Utf8NoBom)
    if (Test-Path -LiteralPath $Path) {
        [System.IO.File]::Replace($tmpPath, $Path, [NullString]::Value)
    } else {
        [System.IO.File]::Move($tmpPath, $Path)
    }
}

function Get-EmptyClinicJson {
    return '{"schemaVersion":1,"meta":{"createdAt":"' + (Get-Date).ToString('o') + '","updatedAt":"' + (Get-Date).ToString('o') + '","isEmpty":true}}'
}

function Ensure-DailyBackup {
    $today = (Get-Date).ToString('yyyy-MM-dd')
    $dailyPath = Join-Path $BackupsDir "clinic-backup-$today.json"
    if ((Test-Path -LiteralPath $DataFile) -and (-not (Test-Path -LiteralPath $dailyPath))) {
        try {
            $existing = Read-Utf8File -Path $DataFile
            if (-not [string]::IsNullOrWhiteSpace($existing)) {
                Write-AtomicUtf8File -Path $dailyPath -Content $existing
            }
        } catch {
            # Do not block saving if backup copy encounters a transient lock
        }
    }
    # Prune old daily backups (keep newest 30)
    try {
        $old = Get-ChildItem -LiteralPath $BackupsDir -Filter 'clinic-backup-*.json' -File |
            Sort-Object Name -Descending |
            Select-Object -Skip 30
        foreach ($f in $old) {
            Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
        }
    } catch {}
}

function New-PreRestoreBackup {
    if (-not (Test-Path -LiteralPath $DataFile)) { return $null }
    $stamp = (Get-Date).ToString('yyyy-MM-dd_HH-mm-ss')
    $name = "pre-restore-$stamp.json"
    $path = Join-Path $BackupsDir $name
    $existing = Read-Utf8File -Path $DataFile
    Write-AtomicUtf8File -Path $path -Content $existing
    try {
        $old = Get-ChildItem -LiteralPath $BackupsDir -Filter 'pre-restore-*.json' -File |
            Sort-Object Name -Descending |
            Select-Object -Skip 15
        foreach ($f in $old) {
            Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
        }
    } catch {}
    return $name
}

function Send-Bytes {
    param(
        $Response,
        [byte[]]$Bytes,
        [string]$ContentType,
        [int]$StatusCode = 200
    )
    $Response.StatusCode = $StatusCode
    $Response.ContentType = $ContentType
    $Response.Headers['Cache-Control'] = 'no-store, no-cache, must-revalidate'
    $Response.Headers['X-Content-Type-Options'] = 'nosniff'
    $Response.ContentLength64 = $Bytes.LongLength
    if ($Bytes.LongLength -gt 0) {
        $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    }
    $Response.OutputStream.Close()
}

function Send-Json {
    param(
        $Response,
        $Object,
        [int]$StatusCode = 200
    )
    $json = if ($Object -is [string]) { $Object } else { ConvertTo-SafeJson $Object }
    $bytes = $Utf8NoBom.GetBytes($json)
    Send-Bytes -Response $Response -Bytes $bytes -ContentType 'application/json; charset=utf-8' -StatusCode $StatusCode
}

function Read-RequestBody {
    param($Request)
    $reader = New-Object System.IO.StreamReader($Request.InputStream, [System.Text.Encoding]::UTF8)
    try {
        return $reader.ReadToEnd()
    } finally {
        $reader.Close()
    }
}

function Get-MimeType {
    param([string]$Extension)
    switch ($Extension.ToLowerInvariant()) {
        '.html' { return 'text/html; charset=utf-8' }
        '.htm'  { return 'text/html; charset=utf-8' }
        '.css'  { return 'text/css; charset=utf-8' }
        '.js'   { return 'application/javascript; charset=utf-8' }
        '.json' { return 'application/json; charset=utf-8' }
        '.svg'  { return 'image/svg+xml; charset=utf-8' }
        '.png'  { return 'image/png' }
        '.jpg'  { return 'image/jpeg' }
        '.jpeg' { return 'image/jpeg' }
        '.ico'  { return 'image/x-icon' }
        '.woff2'{ return 'font/woff2' }
        '.woff' { return 'font/woff' }
        '.ttf'  { return 'font/ttf' }
        '.md'   { return 'text/markdown; charset=utf-8' }
        default { return 'application/octet-stream' }
    }
}

# Create initial data file if missing
if (-not (Test-Path -LiteralPath $DataFile)) {
    Write-AtomicUtf8File -Path $DataFile -Content (Get-EmptyClinicJson)
}

$Prefix = "http://127.0.0.1:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)

try {
    $Listener.Start()
} catch {
    # Port already bound (likely already running) -> exit quietly
    exit 0
}

$Running = $true

try {
    while ($Running -and $Listener.IsListening) {
        $Context = $null
        try {
            $Context = $Listener.GetContext()
        } catch {
            if (-not $Running -or -not $Listener.IsListening) { break }
            continue
        }

        $Request = $Context.Request
        $Response = $Context.Response
        $Method = $Request.HttpMethod.ToUpperInvariant()
        $Path = $Request.Url.AbsolutePath

        try {
            # Guard: only accept local loopback host headers
            if ($Method -eq 'GET' -and $Path -eq '/api/health') {
                $lastWrite = ''
                $fileSize = 0
                if (Test-Path -LiteralPath $DataFile) {
                    $fi = Get-Item -LiteralPath $DataFile
                    $lastWrite = $fi.LastWriteTime.ToString('o')
                    $fileSize = $fi.Length
                }
                $backupCount = @(Get-ChildItem -LiteralPath $BackupsDir -Filter '*.json' -File -ErrorAction SilentlyContinue).Count
                Send-Json -Response $Response -Object @{
                    ok = $true
                    port = $Port
                    dataFile = $DataFile
                    dataDir = $DataDir
                    backupsDir = $BackupsDir
                    lastModified = $lastWrite
                    fileSize = $fileSize
                    backupCount = $backupCount
                }
                continue
            }

            if ($Method -eq 'GET' -and $Path -eq '/api/data') {
                if (-not (Test-Path -LiteralPath $DataFile)) {
                    Write-AtomicUtf8File -Path $DataFile -Content (Get-EmptyClinicJson)
                }
                $content = Read-Utf8File -Path $DataFile
                $bytes = $Utf8NoBom.GetBytes($content)
                Send-Bytes -Response $Response -Bytes $bytes -ContentType 'application/json; charset=utf-8' -StatusCode 200
                continue
            }

            if ($Method -eq 'POST' -and $Path -eq '/api/data') {
                $body = Read-RequestBody -Request $Request
                if (-not (Test-ValidJsonObject -Text $body)) {
                    Send-Json -Response $Response -Object @{ ok = $false; error = 'INVALID_JSON' } -StatusCode 400
                    continue
                }
                Ensure-DailyBackup
                Write-AtomicUtf8File -Path $DataFile -Content $body
                $fi = Get-Item -LiteralPath $DataFile
                Send-Json -Response $Response -Object @{
                    ok = $true
                    savedAt = $fi.LastWriteTime.ToString('o')
                    fileSize = $fi.Length
                }
                continue
            }

            if ($Method -eq 'GET' -and $Path -eq '/api/backups') {
                $files = Get-ChildItem -LiteralPath $BackupsDir -Filter '*.json' -File -ErrorAction SilentlyContinue |
                    Sort-Object LastWriteTime -Descending
                $list = @()
                foreach ($f in $files) {
                    $kind = if ($f.Name.StartsWith('pre-restore-')) { 'pre-restore' } else { 'daily' }
                    $list += @{
                        name = $f.Name
                        size = $f.Length
                        modifiedAt = $f.LastWriteTime.ToString('o')
                        kind = $kind
                    }
                }
                Send-Json -Response $Response -Object @{ ok = $true; backups = $list; backupsDir = $BackupsDir }
                continue
            }

            if ($Method -eq 'POST' -and $Path -eq '/api/backup-now') {
                if (-not (Test-Path -LiteralPath $DataFile)) {
                    Send-Json -Response $Response -Object @{ ok = $false; error = 'NO_DATA_FILE' } -StatusCode 404
                    continue
                }
                $stamp = (Get-Date).ToString('yyyy-MM-dd_HH-mm-ss')
                $name = "manual-backup-$stamp.json"
                $dest = Join-Path $BackupsDir $name
                $existing = Read-Utf8File -Path $DataFile
                Write-AtomicUtf8File -Path $dest -Content $existing
                Send-Json -Response $Response -Object @{ ok = $true; name = $name; path = $dest }
                continue
            }

            if ($Method -eq 'POST' -and $Path -eq '/api/restore') {
                $body = Read-RequestBody -Request $Request
                if (-not (Test-ValidJsonObject -Text $body)) {
                    Send-Json -Response $Response -Object @{ ok = $false; error = 'INVALID_JSON' } -StatusCode 400
                    continue
                }
                $payload = $null
                if ($HasWebExt) {
                    $ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
                    $ser.MaxJsonLength = [int]::MaxValue
                    $payload = $ser.DeserializeObject($body)
                } else {
                    $payload = $body | ConvertFrom-Json
                }

                $restoreJson = $null
                if ($payload -is [System.Collections.IDictionary] -and $payload.ContainsKey('backupName')) {
                    $reqName = [string]$payload['backupName']
                    $safeName = [System.IO.Path]::GetFileName($reqName)
                    if ($safeName -ne $reqName -or -not $safeName.EndsWith('.json')) {
                        Send-Json -Response $Response -Object @{ ok = $false; error = 'INVALID_BACKUP_NAME' } -StatusCode 400
                        continue
                    }
                    $target = Join-Path $BackupsDir $safeName
                    if (-not (Test-Path -LiteralPath $target)) {
                        Send-Json -Response $Response -Object @{ ok = $false; error = 'BACKUP_NOT_FOUND' } -StatusCode 404
                        continue
                    }
                    $restoreJson = Read-Utf8File -Path $target
                } elseif ($payload.PSObject -and $payload.PSObject.Properties['backupName']) {
                    $reqName = [string]$payload.backupName
                    $safeName = [System.IO.Path]::GetFileName($reqName)
                    if ($safeName -ne $reqName -or -not $safeName.EndsWith('.json')) {
                        Send-Json -Response $Response -Object @{ ok = $false; error = 'INVALID_BACKUP_NAME' } -StatusCode 400
                        continue
                    }
                    $target = Join-Path $BackupsDir $safeName
                    if (-not (Test-Path -LiteralPath $target)) {
                        Send-Json -Response $Response -Object @{ ok = $false; error = 'BACKUP_NOT_FOUND' } -StatusCode 404
                        continue
                    }
                    $restoreJson = Read-Utf8File -Path $target
                } else {
                    # Direct JSON data object upload
                    $restoreJson = $body
                }

                if (-not (Test-ValidJsonObject -Text $restoreJson)) {
                    Send-Json -Response $Response -Object @{ ok = $false; error = 'CORRUPT_BACKUP' } -StatusCode 400
                    continue
                }

                $safetyName = New-PreRestoreBackup
                Write-AtomicUtf8File -Path $DataFile -Content $restoreJson
                $fi = Get-Item -LiteralPath $DataFile
                Send-Json -Response $Response -Object @{
                    ok = $true
                    safetyBackup = $safetyName
                    restoredAt = $fi.LastWriteTime.ToString('o')
                }
                continue
            }

            if ($Method -eq 'POST' -and $Path -eq '/api/open-data-folder') {
                Start-Process -FilePath 'explorer.exe' -ArgumentList ('"' + $DataDir + '"') | Out-Null
                Send-Json -Response $Response -Object @{ ok = $true; dataDir = $DataDir }
                continue
            }

            if ($Method -eq 'POST' -and $Path -eq '/api/shutdown') {
                Send-Json -Response $Response -Object @{ ok = $true; closing = $true }
                $Running = $false
                continue
            }

            if ($Method -eq 'GET' -and $Path -eq '/favicon.ico') {
                $svgIcon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0f766e"/><path d="M27 14h10v13h13v10H37v13H27V37H14V27h13z" fill="#fff"/></svg>'
                $bytes = $Utf8NoBom.GetBytes($svgIcon)
                Send-Bytes -Response $Response -Bytes $bytes -ContentType 'image/svg+xml; charset=utf-8' -StatusCode 200
                continue
            }

            # Static files (GET only)
            if ($Method -ne 'GET' -and $Method -ne 'HEAD') {
                Send-Json -Response $Response -Object @{ ok = $false; error = 'METHOD_NOT_ALLOWED' } -StatusCode 405
                continue
            }

            $relPath = if ($Path -eq '/' -or $Path -eq '') { 'index.html' } else { [System.Uri]::UnescapeDataString($Path.TrimStart('/')) }
            $relPath = $relPath -replace '/', '\'

            # Block sensitive internal files/dirs from static serving
            $topSeg = ($relPath -split '\\')[0].ToLowerInvariant()
            if ($topSeg -eq 'data' -or $relPath.ToLowerInvariant().EndsWith('.ps1') -or $relPath.ToLowerInvariant().EndsWith('.bat')) {
                Send-Json -Response $Response -Object @{ ok = $false; error = 'FORBIDDEN' } -StatusCode 403
                continue
            }

            $candidate = [System.IO.Path]::GetFullPath((Join-Path $RootDir $relPath))
            $rootWithSep = $RootDir + [System.IO.Path]::DirectorySeparatorChar
            if (-not $candidate.StartsWith($rootWithSep, [System.StringComparison]::OrdinalIgnoreCase)) {
                Send-Json -Response $Response -Object @{ ok = $false; error = 'FORBIDDEN' } -StatusCode 403
                continue
            }

            if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
                Send-Json -Response $Response -Object @{ ok = $false; error = 'NOT_FOUND' } -StatusCode 404
                continue
            }

            $ext = [System.IO.Path]::GetExtension($candidate)
            $mime = Get-MimeType -Extension $ext
            $bytes = [System.IO.File]::ReadAllBytes($candidate)
            if ($Method -eq 'HEAD') {
                Send-Bytes -Response $Response -Bytes ([byte[]]@()) -ContentType $mime -StatusCode 200
            } else {
                Send-Bytes -Response $Response -Bytes $bytes -ContentType $mime -StatusCode 200
            }
        } catch {
            try {
                $errLine = (Get-Date).ToString('o') + ' ' + $Method + ' ' + $Path + ' ' + $_.Exception.ToString() + ' AT: ' + $_.InvocationInfo.PositionMessage
                [System.IO.File]::AppendAllText((Join-Path $DataDir 'server-error.log'), $errLine + "`r`n", $Utf8NoBom)
            } catch {}
            try {
                Send-Json -Response $Response -Object @{
                    ok = $false
                    error = 'SERVER_ERROR'
                    message = $_.Exception.Message
                } -StatusCode 500
            } catch {}
        }
    }
} finally {
    try { $Listener.Stop() } catch {}
    try { $Listener.Close() } catch {}
}
