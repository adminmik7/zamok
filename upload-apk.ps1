#!/usr/bin/env pwsh
$tokenPath = "D:\dev\zamok\github_token"
$token = Get-Content $tokenPath | Where-Object { $_ -notmatch '\r' }
$uploadUrl = "https://uploads.github.com/repos/adminmik7/zamok/releases/422829354/assets?name=zamok-debug.apk"
$apkPath = "D:\dev\zamok\build\apk\zamok-debug.apk"
$bytes = [System.IO.File]::ReadAllBytes($apkPath)
$headers = @{}
$headers["Authorization"] = "token $token"
$headers["Content-Type"] = "application/octet-stream"
Invoke-RestMethod -Method Post -Uri $uploadUrl -Headers $headers -Body $bytes
Write-Host "APK uploaded successfully"