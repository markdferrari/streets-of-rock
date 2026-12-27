# Local AWS deployment permissions

Use an IAM user with locally configured access keys in a named AWS CLI v2 profile. The workflow does not create users, keys or deployment roles. Credentials stay in the AWS shared configuration/credential files outside the repository. `expectedAccountId` is checked through STS before mutations. Remove ambient access-key/session-token or custom endpoint overrides before running the tool; the configured profile is authoritative. Never use CLI `--debug` logs as evidence.

Provisioning and publishing can use different IAM policies attached to the same local operator as needed. CLI validation adds ownership checks, but does not replace IAM authorization. Review the account's existing permission boundaries and SCPs when an operation is denied.

## Provisioning policy scope

| Service | Actions used | Resource boundary |
| --- | --- | --- |
| STS | `sts:GetCallerIdentity` | Caller identity; no resource ARN |
| CloudFormation | `ListStacks`, `DescribeStacks`, `CreateChangeSet`, `DescribeChangeSet`, `DeleteChangeSet`, `ExecuteChangeSet`, `UpdateTerminationProtection`, `ListStackResources`, `DeleteStack` | Owned `<deploymentName>-certificate` and `<deploymentName>-hosting` stack/change-set ARNs; list operations require `*` |
| ACM | `RequestCertificate`, `DescribeCertificate`, `DeleteCertificate`, `AddTagsToCertificate`, `ListTagsForCertificate` | Certificate in `us-east-1`; requesting a not-yet-existing certificate needs the supported create-resource wildcard |
| Route 53 | `GetHostedZone`, `ListResourceRecordSets`, `ChangeResourceRecordSets`, `GetChange` | Existing public hosted-zone ARN and required change ARN; constrain DNS changes to chosen A/AAAA hostname and certificate validation CNAME names using Route 53 condition keys |
| S3 | `CreateBucket`, `GetBucketLocation`, `GetBucketAcl`, `GetBucketPolicy`, `PutBucketPolicy`, `DeleteBucketPolicy`, `GetBucketPublicAccessBlock`, `PutBucketPublicAccessBlock`, `GetBucketOwnershipControls`, `PutBucketOwnershipControls`, `GetEncryptionConfiguration`, `PutEncryptionConfiguration`, `GetBucketTagging`, `PutBucketTagging`, `DeleteBucket` | CloudFormation-generated owned bucket name; creation cannot depend on a tag that does not exist yet; constrain name/prefix and expected account |
| CloudFront | `CreateDistribution`, `GetDistribution`, `GetDistributionConfig`, `UpdateDistribution`, `DeleteDistribution`, `TagResource`, `UntagResource`, `ListTagsForResource`; create/get/update/delete origin access control, cache policy and response headers policy; `CreateFunction`, `DescribeFunction`, `GetFunction`, `UpdateFunction`, `PublishFunction`, `DeleteFunction` | Owned distribution and `<stack>-router` function; service create/list APIs may require `*` where no existing resource ARN exists |

CloudFormation acts with the caller's permissions because no service role is introduced. Its resource-provider operations may additionally need supported read/list actions; a denied operation identifies the service/operation and fails rather than silently widening permissions. Check AWS service authorization references before installing an account-specific policy. Do not substitute an administrator policy for these boundaries.

The certificate stack creates DNS validation through ACM/CloudFormation. The hosted zone itself is never a stack resource. Shared/ambiguous validation records are inspected manually on removal; never delete them solely from a matching name.

## Publication policy scope

Keep STS/account and Route 53 read checks, owned CloudFormation list/describe/change-set/execute actions, owned CloudFront function get/update/publish and distribution reads. CloudFormation publication uses the previous template and changes only build/publication parameters. Scope function actions to the owned router, and stack actions to the hosting stack. No distribution replacement, DNS changes, certificate creation or IAM writes are needed for ordinary publication.

Add `s3:ListBucket` for the owned bucket, constrained to release/publication/operations prefixes where supported, and `s3:GetObject`/`s3:PutObject` under those prefixes. `s3:HeadObject` is authorized by `s3:GetObject`. Staging uses conditional writes to prevent overwrite, reads every object back and checks metadata/digests. No delete permission is required for publishing. Operator records under `operations/` remain inaccessible through CloudFront.

The CloudFront OAC bucket policy grants only distribution-scoped `s3:GetObject` under `releases/*` and `publications/*`; public bucket access is blocked. The local operator policy, not CloudFront, accesses `operations/*`.

## Removal and retention

`review-remove` lists the owned stack resource inventory without deleting anything. Explicit `remove` additionally requires termination-protection updates and owned-stack deletion. The bucket is retained, continuing to consume paid storage. The existing zone and unrelated records remain external.

`purge-retained` is a separate destructive owner operation requiring the original removal receipt and exact bucket confirmation. It verifies deployment tags and expected bucket owner, requires both stacks to be absent, refuses versioned buckets and uses `s3:GetBucketVersioning`, `s3:GetBucketTagging`, `s3:GetBucketAcl`, `s3:ListBucket`, `s3:DeleteObject` and `s3:DeleteBucket` on that owned bucket. Use only when permanent removal of all retained releases is intended.

## Cost drivers

No traffic forecast or spending cap is supplied. Account for retained S3 bytes/object requests, CloudFront requests/data transfer and Function invocations, plus existing Route 53/domain charges. CloudFront's automatic compression does not cover every engine-size payload; measure actual hosted transfer. No free-tier or fixed-cost promise is made. Check current [S3 pricing](https://aws.amazon.com/s3/pricing/), [CloudFront pricing](https://aws.amazon.com/cloudfront/pricing/) and [Route 53 pricing](https://aws.amazon.com/route53/pricing/) for the deployment's usage and region.
