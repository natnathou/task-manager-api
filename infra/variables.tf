variable "project_name" {
  description = "Prefix for resource names and the ECR repository name."
  type        = string
  default     = "task-api"
}

variable "aws_region" {
  description = "AWS region to deploy to."
  type        = string
  default     = "eu-west-1"
}

variable "instance_type" {
  description = "EC2 instance type. Keep an x86 type: the GitHub runners build amd64 images."
  type        = string
  default     = "t3.micro"
}

variable "ssh_cidr" {
  description = "CIDR allowed to reach SSH (port 22), for example 203.0.113.7/32. No default on purpose: never open SSH to the world."
  type        = string

  validation {
    condition     = can(cidrhost(var.ssh_cidr, 0)) && var.ssh_cidr != "0.0.0.0/0"
    error_message = "ssh_cidr must be a valid CIDR and must not be 0.0.0.0/0."
  }
}

variable "ssh_public_key" {
  description = "SSH public key (the content of a .pub file) installed on the instance. A public key is not a secret."
  type        = string
}

variable "github_repository" {
  description = "GitHub repository allowed to deploy, as owner/name."
  type        = string

  validation {
    condition     = can(regex("^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$", var.github_repository))
    error_message = "github_repository must look like owner/name."
  }
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub OIDC identity provider. An account can have only one: set to false if it already exists."
  type        = bool
  default     = true
}
