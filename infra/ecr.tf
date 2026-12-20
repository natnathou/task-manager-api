resource "aws_ecr_repository" "app" {
  name = var.project_name

  # Every image is tagged with its commit SHA and a tag is never overwritten,
  # so a deployed version can always be traced and redeployed.
  image_tag_mutability = "IMMUTABLE"
  # Lets `terraform destroy` remove the repository with its images.
  force_delete = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "app" {
  repository = aws_ecr_repository.app.name

  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Keep the last 10 images"
      selection = {
        tagStatus   = "any"
        countType   = "imageCountMoreThan"
        countNumber = 10
      }
      action = { type = "expire" }
    }]
  })
}
