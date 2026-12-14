$base = 'http://localhost:3101/api'
$login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -Body (@{ email = 'asef@example.com'; password = 'password123' } | ConvertTo-Json) -ContentType 'application/json'
$headers = @{ Authorization = "Bearer $($login.token)" }

$convBody = @{
  subject      = 'Urgent: cannot login'
  body         = 'Hi, our team cannot sign in since this morning.'
  contactName  = 'Jane Doe'
  contactEmail = 'jane@acme.test'
  priority     = 'HIGH'
  channel      = 'PORTAL'
} | ConvertTo-Json
$conv = Invoke-RestMethod -Uri "$base/conversations" -Method Post -Headers $headers -Body $convBody -ContentType 'application/json'
Write-Output "TICKET: $($conv.reference) | priority=$($conv.priority) | tags=$($conv.tags.name -join ',')"

$msgBody = @{ body = 'Thanks for reporting - investigating now.'; internal = $false } | ConvertTo-Json
$msg = Invoke-RestMethod -Uri "$base/conversations/$($conv.id)/messages" -Method Post -Headers $headers -Body $msgBody -ContentType 'application/json'
Write-Output "REPLY: $($msg.body) | author=$($msg.authorType)"

$list = Invoke-RestMethod -Uri "$base/conversations" -Headers $headers
Write-Output "LIST: $($list.items.Count) conversation(s), newest=$($list.items[0].reference)"

$events = Invoke-RestMethod -Uri "$base/analytics/overview" -Headers $headers -ErrorAction SilentlyContinue
if ($events) { Write-Output "ANALYTICS: $($events | ConvertTo-Json -Compress)" }
