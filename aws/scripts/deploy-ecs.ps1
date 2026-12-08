<#
.SYNOPSIS
  Registers and deploys one selected ECS task definition using an immutable image tag.
.DESCRIPTION
  Re-run with a prior image tag to roll back that service. -DryRun renders the selected
  task definition locally and does not call ECS.
.EXAMPLE
  .\aws\scripts\deploy-ecs.ps1 -Service auth-service -ImageTag 20261207-a1b2c3d -ClusterName smart-campus-cluster -AwsAccountId 123456789012 -DryRun
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("auth-service", "student-service", "faculty-service", "course-service", "attendance-service", "announcement-service", "dashboard-service", "api-gateway", "frontend")]
  [string]$Service,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^(?:v?\d+\.\d+\.\d+|\d{8}-[A-Fa-f0-9]{7,40})$')]
  [string]$ImageTag,

  [Parameter(Mandatory = $true)]
  [string]$ClusterName,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^\d{12}$')]
  [string]$AwsAccountId,

  [Parameter(Mandatory = $false)]
  [string]$AwsRegion = "ap-south-1",

  [Parameter(Mandatory = $false)]
  [string]$AlbDnsName = "localhost",

  [Parameter(Mandatory = $false)]
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$taskDefinitionFiles = @{
  "auth-service" = "auth-service.json"
  "student-service" = "student-service.json"
  "faculty-service" = "faculty-service.json"
  "course-service" = "course-service.json"
  "attendance-service" = "attendance-service.json"
  "announcement-service" = "announcement-service.json"
  "dashboard-service" = "dashboard-service.json"
  "api-gateway" = "api-gateway.json"
  "frontend" = "frontend.json"
}
$ecsServiceNames = @{
  "auth-service" = "smart-campus-auth-service"
  "student-service" = "smart-campus-student-service"
  "faculty-service" = "smart-campus-faculty-service"
  "course-service" = "smart-campus-course-service"
  "attendance-service" = "smart-campus-attendance-service"
  "announcement-service" = "smart-campus-announcement-service"
  "dashboard-service" = "smart-campus-dashboard-service"
  "api-gateway" = "smart-campus-api-gateway-service"
  "frontend" = "smart-campus-frontend-service"
}
$repository = if ($Service -eq "api-gateway") { "smart-campus-api-gateway" } elseif ($Service -eq "frontend") { "smart-campus-frontend" } else { "smart-campus-$Service" }
$imageUri = "$AwsAccountId.dkr.ecr.$AwsRegion.amazonaws.com/${repository}:$ImageTag"
$templatePath = Join-Path "aws/task-definitions" $taskDefinitionFiles[$Service]
$raw = Get-Content $templatePath -Raw
$rendered = $raw.Replace("<AWS_ACCOUNT_ID>", $AwsAccountId).Replace("<AWS_REGION>", $AwsRegion).Replace("<ALB_DNS_NAME>", $AlbDnsName).Replace("<IMAGE_TAG>", $ImageTag)
if ($rendered.Contains(":latest") -or $rendered.Contains("<IMAGE_TAG>")) { throw "Task definition still contains a mutable or unresolved image tag." }
if (-not $rendered.Contains($imageUri)) { throw "The selected task definition image does not match the selected service and tag." }

$tmpFile = [System.IO.Path]::GetTempFileName()
try {
  Set-Content -Path $tmpFile -Value $rendered -Encoding UTF8
  if ($DryRun) {
    Write-Host "[DryRun] Rendered $Service with image tag $ImageTag. No AWS commands were run."
    Write-Host "[DryRun] Would deploy only ECS service $($ecsServiceNames[$Service]) in cluster $ClusterName."
    return
  }

  Write-Host "Registering task definition for $Service with image tag $ImageTag."
  $tdArn = aws ecs register-task-definition --region $AwsRegion --cli-input-json "file://$tmpFile" --query "taskDefinition.taskDefinitionArn" --output text
  if ($LASTEXITCODE -ne 0 -or -not $tdArn) { throw "Task definition registration failed for $Service." }
  Write-Host "Updating ECS service $($ecsServiceNames[$Service]) to the registered task definition."
  aws ecs update-service --region $AwsRegion --cluster $ClusterName --service $ecsServiceNames[$Service] --task-definition $tdArn --force-new-deployment | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "ECS service update failed for $Service." }
  Write-Host "Deployment requested for $Service."
}
finally {
  Remove-Item $tmpFile -Force -ErrorAction SilentlyContinue
}
