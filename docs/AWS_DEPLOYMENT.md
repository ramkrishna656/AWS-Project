# AWS ECS Fargate & ECR Deployment Guide

Production deployment guide for **Smart Campus Management System** on **Amazon ECR**, **Amazon ECS (AWS Fargate)**, **AWS Application Load Balancer (ALB)**, **AWS Cloud Map** (`smart-campus.local`), **AWS Secrets Manager**, and **Amazon CloudWatch Logs**.

> [!IMPORTANT]
> All AWS task definitions ([aws/task-definitions/](file:///aws/task-definitions/)) and deployment scripts ([aws/scripts/](file:///aws/scripts/)) use placeholders (`<AWS_ACCOUNT_ID>`, `<AWS_REGION>`, `<IMAGE_TAG>`, `<ALB_DNS_NAME>`) and do not modify live AWS infrastructure unless explicitly executed by an authorized operator.

---

## 1. Production AWS Topology

```mermaid
flowchart TB
  User["Users / Browsers"] -->|HTTPS :443| ALB["AWS Application Load Balancer"]

  subgraph VPC ["Amazon VPC (Private Subnets — ECS Fargate)"]
    ALB -->|"/* (Default Rule)"| FE["smart-campus-frontend-service (:5173)"]
    ALB -->|"/api/* (Priority 10)"| GW["smart-campus-api-gateway-service (:5000)"]

    GW -->|"http://auth-service.smart-campus.local:5001"| Auth["smart-campus-auth-service (:5001)"]
    GW -->|"http://student-service.smart-campus.local:5002"| Stu["smart-campus-student-service (:5002)"]
    GW -->|"http://faculty-service.smart-campus.local:5003"| Fac["smart-campus-faculty-service (:5003)"]
    GW -->|"http://course-service.smart-campus.local:5004"| Crs["smart-campus-course-service (:5004)"]
    GW -->|"http://attendance-service.smart-campus.local:5005"| Att["smart-campus-attendance-service (:5005)"]
    GW -->|"http://announcement-service.smart-campus.local:5006"| Ann["smart-campus-announcement-service (:5006)"]
    GW -->|"http://dashboard-service.smart-campus.local:5007"| Dash["smart-campus-dashboard-service (:5007)"]
  end

  Secrets["AWS Secrets Manager\n(smart-campus/production)"] -.->|ecsTaskExecutionRole| VPC
  VPC -->|awslogs| CW["Amazon CloudWatch Logs"]
  VPC -->|TLS 27017| Atlas[("MongoDB Atlas\n7 Dedicated Databases")]
```

---

## 2. ECR Repositories & Immutable Image Tags

Create one ECR repository per image with `IMMUTABLE` tags and `scanOnPush=true`:
- `smart-campus-frontend`
- `smart-campus-api-gateway`
- `smart-campus-auth-service`
- `smart-campus-student-service`
- `smart-campus-faculty-service`
- `smart-campus-course-service`
- `smart-campus-attendance-service`
- `smart-campus-announcement-service`
- `smart-campus-dashboard-service`

Build and push individual images using [build-and-push-ecr.ps1](file:///aws/scripts/build-and-push-ecr.ps1) (rejects `:latest`, verifies `imageTagMutability == IMMUTABLE`):

```powershell
.\aws\scripts\build-and-push-ecr.ps1 `
  -Service auth-service `
  -AwsAccountId "<AWS_ACCOUNT_ID>" `
  -AwsRegion "<AWS_REGION>" `
  -Tag "<IMMUTABLE_VERSION_TAG>"
```

*(For `frontend`, pass `-ViteApiUrl "/api"` when behind the same-origin ALB.)*

---

## 3. Secrets Manager & IAM Configuration

Create the secret `smart-campus/production` in AWS Secrets Manager containing:
- `JWT_SECRET` (32+ random characters, >=16 unique)
- `INTERNAL_SERVICE_SECRET` (separate 32+ random characters, >=16 unique)
- `AUTH_MONGODB_URI`, `STUDENT_MONGODB_URI`, `FACULTY_MONGODB_URI`, `COURSE_MONGODB_URI`, `ATTENDANCE_MONGODB_URI`, `ANNOUNCEMENT_MONGODB_URI`, `DASHBOARD_MONGODB_URI`

Ensure `ecsTaskExecutionRole-SmartCampus` grants `AmazonECSTaskExecutionRolePolicy` plus `secretsmanager:GetSecretValue` (and `kms:Decrypt` if CMK-encrypted) scoped to the `smart-campus/production` secret ARN.

---

## 4. Networking, Security Groups & ALB Routing

| Security Group | Inbound | Outbound |
|---|---|---|
| `sg-smart-campus-alb` | `80`, `443` from `0.0.0.0/0` | `5000`, `5173` to `sg-smart-campus-ecs` |
| `sg-smart-campus-ecs` | `5000`, `5173` from `sg-smart-campus-alb`; `5001–5007` self-referenced from `sg-smart-campus-ecs` | `443` (ECR/Secrets/Logs), `27017` (MongoDB Atlas), `5001–5007` to `sg-smart-campus-ecs` |

ALB target groups (`target-type: ip`):
- `tg-frontend`: port `5173`, health check `/` (`200`), default rule `/*`
- `tg-api-gateway`: port `5000`, health check `/readyz` (`200`), path rule `/api/*`

Ports `5001–5007` must never be attached to public ALB target groups.

---

## 5. Independent ECS Service Deployment & Rollback

All 9 task definitions live in [aws/task-definitions/](file:///aws/task-definitions/) (`api-gateway.json`, `frontend.json`, and 7 service JSONs). Every container configures `/readyz` health checks (`/` for frontend), dedicated CloudWatch log groups (`/ecs/smart-campus-*`), and AWS Cloud Map service discovery hostnames (`*.smart-campus.local`).

Deploy or roll back a single service cleanly with [deploy-ecs.ps1](file:///aws/scripts/deploy-ecs.ps1):

```powershell
# Preflight validation (no AWS changes)
.\aws\scripts\deploy-ecs.ps1 `
  -Service auth-service `
  -ImageTag "<IMMUTABLE_VERSION_TAG>" `
  -ClusterName "smart-campus-cluster" `
  -AwsAccountId "<AWS_ACCOUNT_ID>" `
  -AwsRegion "<AWS_REGION>" `
  -DryRun

# Deploy updated revision for one service and wait for stability
.\aws\scripts\deploy-ecs.ps1 `
  -Service auth-service `
  -ImageTag "<IMMUTABLE_VERSION_TAG>" `
  -ClusterName "smart-campus-cluster" `
  -AwsAccountId "<AWS_ACCOUNT_ID>" `
  -AwsRegion "<AWS_REGION>"
```

To roll back a single service to a prior task definition revision without affecting sibling services:
```powershell
aws ecs update-service `
  --cluster smart-campus-cluster `
  --service smart-campus-auth-service `
  --task-definition "smart-campus-auth-service:<PREVIOUS_REVISION>" `
  --force-new-deployment `
  --region "<AWS_REGION>"
```
