$localNode = "C:\Users\11456\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
$nodeCommand = if (Test-Path $localNode) { $localNode } else { "node" }

Set-Location $PSScriptRoot
& $nodeCommand ".\server.js"
