$token = Get-Content "D:\dev\zamok\github_token" | Where-Object { $_ -notmatch "`r" } | Select-Object -First 1

# Create v1.14 release
$bodyRelease = @{tag_name="v1.14"; name="Version 1.14"}
$release = Invoke-RestMethod -Method POST -Uri "https://api.github.com/repos/adminmik7/zamok/releases" -Headers @{Authorization = "token $token"} -Body $bodyRelease
Write-Output "Created release: " $release.id " - " $release.tag_name

# Upload APK
$apkPath = "D:\dev\zamok\build\apk\zamok-debug.apk"
$bytes = [System.IO.File]::ReadAllBytes($apkPath)

# Get upload URL from created release
$uploadUrl = $release.upload_url -replace "{?name,label}", ""

# Build multipart form data
$guid = [Guid]::NewGuid()
$boundary = "----WebKitFormBoundary" + $guid.ToString().Substring(0, 8)
$contentType = "multipart/form-data; boundary=$boundary"

$body = ""
$body += "--" + $boundary + "`r`n"
$body += "Content-Disposition: form-data; name=`"file`"; filename=`"zamok-debug.apk`"`r`n"
$body += "Content-Type: application/octet-stream`r`n`r`n"
$body += $bytes
$body += "`r`n--" + $boundary + "--`r`n"

# Upload
$result = Invoke-RestMethod -Method Post -Uri $uploadUrl -Headers @{Authorization = "token $token"} -Body $body -ContentType $contentType
Write-Output "APK uploaded successfully!"
Write-Output "Download URL: " $result.browser_download_url