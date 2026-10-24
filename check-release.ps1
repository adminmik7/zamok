$token = Get-Content "D:\dev\zamok\github_token" | Where-Object { $_ -notmatch "`r" } | Select-Object -First 1
$releases = Invoke-RestMethod -Method Get -Uri "https://api.github.com/repos/adminmik7/zamok/releases" -Headers @{Authorization = "token $token"}
Write-Output "All releases:"
foreach ($r in $releases) {
    Write-Output "  - " $r.tag_name " (" $r.name ")"
}