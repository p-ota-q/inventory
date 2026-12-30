# わざと危なく書いた見本。apply しないこと。
# 検査の道具が何を見つけるかを確かめるためだけに置いている。

resource "aws_s3_bucket" "sample" {
  bucket = "config-scan-sample-bucket"
}

# 公開のアクセスを止めていない
resource "aws_s3_bucket_public_access_block" "sample" {
  bucket                  = aws_s3_bucket.sample.id
  block_public_acls       = false
  block_public_policy     = false
  ignore_public_acls      = false
  restrict_public_buckets = false
}

# どこからでも SSH を受け付ける
resource "aws_security_group" "ssh_from_anywhere" {
  name        = "config-scan-sample-ssh"
  description = "sample"

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 暗号化していないディスク・公開の IP
resource "aws_instance" "sample" {
  ami                         = "ami-00000000000000000"
  instance_type               = "t3.micro"
  associate_public_ip_address = true

  root_block_device {
    encrypted = false
  }

  # IMDSv1 を許している（トークンなしでメタデータが読める）
  metadata_options {
    http_tokens = "optional"
  }
}
