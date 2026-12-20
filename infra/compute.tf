# Latest Amazon Linux 2023 AMI, resolved at apply time instead of hard-coded.
data "aws_ssm_parameter" "al2023_ami" {
  name = "/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64"
}

data "aws_iam_policy_document" "ec2_assume_role" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}

# The instance role lets SSM run commands on it and lets it pull images from ECR.
resource "aws_iam_role" "instance" {
  name_prefix        = "${var.project_name}-instance-"
  assume_role_policy = data.aws_iam_policy_document.ec2_assume_role.json
}

resource "aws_iam_role_policy_attachment" "instance_ssm" {
  role       = aws_iam_role.instance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_role_policy_attachment" "instance_ecr_read" {
  role       = aws_iam_role.instance.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly"
}

resource "aws_iam_instance_profile" "instance" {
  name_prefix = "${var.project_name}-"
  role        = aws_iam_role.instance.name
}

resource "aws_key_pair" "admin" {
  key_name_prefix = "${var.project_name}-"
  public_key      = var.ssh_public_key
}

resource "aws_instance" "app" {
  ami                    = data.aws_ssm_parameter.al2023_ami.value
  instance_type          = var.instance_type
  subnet_id              = data.aws_subnets.default.ids[0]
  vpc_security_group_ids = [aws_security_group.app.id]
  iam_instance_profile   = aws_iam_instance_profile.instance.name
  key_name               = aws_key_pair.admin.key_name

  # Installs Docker and writes the production environment file (see user-data.sh.tftpl).
  user_data = templatefile("${path.module}/user-data.sh.tftpl", {
    # Single source of truth for the production settings.
    app_env = file("${path.module}/../backend/.env.production.example")
  })
  user_data_replace_on_change = true

  # IMDSv2 only, with a hop limit of 1: containers cannot reach the instance role credentials.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 12
    encrypted   = true
  }

  tags = {
    Name = var.project_name
  }

  lifecycle {
    # The "latest AL2023" pointer moves every few weeks. Without this, a later
    # `terraform apply` would replace the instance (data and container lost).
    ignore_changes = [ami]
  }
}

# A fixed address, so the live URL survives a stop and start.
resource "aws_eip" "app" {
  instance = aws_instance.app.id
  domain   = "vpc"
}
