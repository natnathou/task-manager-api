output "public_ip" {
  description = "Elastic IP of the instance."
  value       = aws_eip.app.public_ip
}

output "app_url" {
  description = "Live URL: GET <app_url>/health answers 200 once the first deploy has run."
  value       = "http://${aws_eip.app.public_ip}"
}

output "ssh_command" {
  description = "How to open a shell on the instance."
  value       = "ssh ec2-user@${aws_eip.app.public_ip}"
}

output "instance_id" {
  description = "Value of the GitHub variable EC2_INSTANCE_ID."
  value       = aws_instance.app.id
}

output "ecr_repository" {
  description = "Value of the GitHub variable ECR_REPOSITORY."
  value       = aws_ecr_repository.app.name
}

output "github_actions_role_arn" {
  description = "Value of the GitHub variable AWS_ROLE_ARN."
  value       = aws_iam_role.github_actions.arn
}

output "aws_region" {
  description = "Value of the GitHub variable AWS_REGION."
  value       = var.aws_region
}
