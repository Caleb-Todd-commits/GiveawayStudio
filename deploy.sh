#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
export AWS_DEFAULT_REGION=us-east-1
account=$(aws sts get-caller-identity --query Account --output text)
bucket="giveaway-studio-${account}-us-east-1"
if ! aws s3api head-bucket --bucket "$bucket" 2>/dev/null; then aws s3api create-bucket --bucket "$bucket"; fi
aws s3api put-public-access-block --bucket "$bucket" --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
test -f node_modules/chessops/package.json || npm ci --omit=dev
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
zip -qr "$tmp/function.zip" handler.mjs game.mjs engine.mjs node_modules
key="code/$(sha256sum "$tmp/function.zip" | cut -d' ' -f1).zip"
aws s3 cp "$tmp/function.zip" "s3://$bucket/$key"
aws s3 cp index.html "s3://$bucket/index.html"
aws cloudformation deploy --stack-name giveaway-studio --template-file stack.yml --parameter-overrides Assets="$bucket" Bundle="$key" --no-fail-on-empty-changeset
url=$(aws cloudformation describe-stacks --stack-name giveaway-studio --query 'Stacks[0].Outputs[0].OutputValue' --output text)
curl -fsS --retry 3 "$url/state" -H 'Content-Type: application/json' -d '{}' >/dev/null
echo "Open $url"
