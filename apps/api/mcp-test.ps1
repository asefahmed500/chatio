$base = 'http://localhost:3101'
$login = Invoke-RestMethod -Uri "$base/api/auth/login" -Method Post -Body (@{ email = 'asef@example.com'; password = 'password123' } | ConvertTo-Json) -ContentType 'application/json'
$h = @{ Authorization = "Bearer $($login.token)" }
$key = Invoke-RestMethod -Uri "$base/api/api-keys" -Method Post -Headers $h -Body (@{
  name = 'MCP smoke test'
  scopes = @('tickets:read', 'tickets:write', 'messages:write', 'analytics:read')
} | ConvertTo-Json) -ContentType 'application/json'
Write-Output "KEY: $($key.key.Substring(0, 16))…"

$headers = @{
  Authorization  = "Bearer $($key.key)"
  'Content-Type' = 'application/json'
  Accept         = 'application/json, text/event-stream'
}
$initBody = @{
  jsonrpc = '2.0'
  id = 1
  method = 'initialize'
  params = @{
    protocolVersion = '2025-06-18'
    capabilities = @{}
    clientInfo = @{ name = 'smoke-test'; version = '1.0.0' }
  }
} | ConvertTo-Json -Depth 8

try {
  $init = Invoke-WebRequest -Uri "$base/mcp" -Method Post -Headers $headers -Body $initBody -TimeoutSec 15
  Write-Output "INIT: $($init.StatusCode) $($init.Headers['Content-Type'])"
  Write-Output ($init.Content.Substring(0, [Math]::Min(400, $init.Content.Length)))

  $listBody = '{ "jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {} }'
  $tools = Invoke-WebRequest -Uri "$base/mcp" -Method Post -Headers $headers -Body $listBody -TimeoutSec 15
  Write-Output "TOOLS: $($tools.StatusCode)"
  Write-Output ($tools.Content.Substring(0, [Math]::Min(1200, $tools.Content.Length)))
} catch {
  Write-Output "MCP ERROR: $($_.Exception.Message)"
  if ($_.ErrorDetails) { Write-Output $_.ErrorDetails.Message }
}
