<#
.SYNOPSIS
  Builds and pushes exactly one versioned Smart Campus image to ECR.
.EXAMPLE
  .\aws\scripts\build-and-push-ecr.ps1 -Service auth-service -AwsAccountId 123456789012 -AwsRegion ap-south-1 -Tag 20261207-a1b2c3d
#>
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet("auth-service", "student-service", "faculty-service", "course-service", "attendance-service", "announcement-service", "dashboard-service", "api-gateway", "frontend")]
  [string]$Service,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^(?:v?\d+\.\d+\.\d+|\d{8}-[A-Fa-f0-9]{7,40})$')]
  [string]$Tag,

  [Parameter(Mandatory = $true)]
  [ValidatePattern('^\d{12}$')]
  [string]$AwsAccountId,

  [Parameter(Mandatory = $false)]
  [string]$AwsRegion = "ap-south-1",

  [Parameter(Mandatory = $false)]
  [string]$ViteApiUrl = "/api",

  [Parameter(Mandatory = $false)]
  [string]$ViteBackendUrl = ""
)

$ErrorActionPreference = "Stop"
$images = @{
  "auth-service" = @{ Repository = "smart-campus-auth-service"; Path = "./services/auth-service" }
  "student-service" = @{ Repository = "smart-campus-student-service"; Path = "./services/student-service" }
  "faculty-service" = @{ Repository = "smart-campus-faculty-service"; Path = "./services/faculty-service" }
  "course-service" = @{ Repository = "smart-campus-course-service"; Path = "./services/course-service" }
  "attendance-service" = @{ Repository = "smart-campus-attendance-service"; Path = "./services/attendance-service" }
  "announcement-service" = @{ Repository = "smart-campus-announcement-service"; Path = "./services/announcement-service" }
  "dashboard-service" = @{ Repository = "smart-campus-dashboard-service"; Path = "./services/dashboard-service" }
  "api-gateway" = @{ Repository = "smart-campus-api-gateway"; Path = "./api-gateway" }
  "frontend" = @{ Repository = "smart-campus-frontend"; Path = "./frontend" }
}
$image = $images[$Service]
$registry = "$AwsAccountId.dkr.ecr.$AwsRegion.amazonaws.com"
$imageUri = "$registry/$($image.Repository):$Tag"

if ($Tag -ieq "latest") { throw "The mutable latest tag is not allowed." }
$tagMutability = aws ecr describe-repositories --region $AwsRegion --repository-names $image.Repository --query "repositories[0].imageTagMutability" --output text
if ($LASTEXITCODE -ne 0 -or $tagMutability -ne "IMMUTABLE") {
  throw "ECR repository $($image.Repository) must exist and have image tag mutability set to IMMUTABLE."
}
$existingTag = aws ecr list-images --region $AwsRegion --repository-name $image.Repository --filter tagStatus=TAGGED --query "imageIds[?imageTag=='$Tag'].imageTag | [0]" --output text
if ($LASTEXITCODE -ne 0) { throw "Could not verify that image tag $Tag is unused in ECR." }
if ($existingTag -and $existingTag -ne "None") { throw "Image tag $Tag already exists; choose a new immutable release tag." }

Write-Host "Logging in to ECR registry $registry"
aws ecr get-login-password --region $AwsRegion | docker login --username AWS --password-stdin $registry
if ($LASTEXITCODE -ne 0) { throw "ECR login failed." }

Write-Host "Building $Service with immutable tag $Tag"
if ($Service -eq "frontend") {
  $dockerBuildArgs = @("build", "--build-arg", "VITE_API_URL=$ViteApiUrl")
  if ($ViteBackendUrl) { $dockerBuildArgs += @("--build-arg", "VITE_BACKEND_URL=$ViteBackendUrl") }
  $dockerBuildArgs += @("-t", $imageUri, $image.Path)
  docker @dockerBuildArgs
} else {
  docker build -t $imageUri $image.Path
}
if ($LASTEXITCODE -ne 0) { throw "Docker build failed for $Service." }

docker push $imageUri
if ($LASTEXITCODE -ne 0) { throw "ECR push failed for $Service." }
Write-Host "Pushed $imageUri"
