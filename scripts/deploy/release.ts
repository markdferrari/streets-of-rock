import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Aws, DeploymentError } from './aws';
import { stackName } from './config';
import { routingCode } from './infra';
import { sha256 } from '../godot/setup';
import { auditFoundationBuild } from '../godot/audit';
import type { FoundationInventory } from '../build-asset-inventory';
export interface ReleaseObject {
    key: string;
    sha256: string;
    bytes: number;
    contentType: string;
}
interface Publication {
    schemaVersion: 1;
    publicationId: string;
    buildId: string;
    previousPublicationId: string;
    inventoryDigest: string;
    objects: ReleaseObject[];
    configDigest: string;
    createdAt: string;
}
interface Receipt {
    reviewDigest?: string;
    kind: 'infrastructure' | 'publish' | 'rollback' | 'remove';
    configDigest: string;
    stack: string;
    region: string;
    changeSetId?: string;
    templateDigest?: string;
    priorPublication?: string;
    publicationId?: string;
    snapshot?: any;
    createdAt: string;
}
const mime: Record<string, string> = { html: 'text/html', js: 'text/javascript', wasm: 'application/wasm', pck: 'application/octet-stream', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg' };
const contentType = (key: string) => mime[key.split('.').at(-1)!] ?? 'application/octet-stream';
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
const param = (stack: any, key: string) => stack?.Parameters?.find((p: any) => p.ParameterKey === key)?.ParameterValue ?? '';
const output = (stack: any, key: string) => stack?.Outputs?.find((p: any) => p.OutputKey === key)?.OutputValue;
const id = (value: string) => { if (typeof value !== 'string' || !/^[a-zA-Z0-9-]{1,100}$/.test(value))
    throw new DeploymentError('Invalid publication ID'); return value; };
const reviewDigest = (change: any) => sha256(JSON.stringify({ StackId: change.StackId, ChangeSetName: change.ChangeSetName, Parameters: change.Parameters, Changes: change.Changes }));
const complete = (stack: any) => ['CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'].includes(stack?.StackStatus);
export function publicationWrapper(buildId: string, publicationId: string): string { routingCode(buildId, publicationId); return `// Publication ${publicationId}\nimportScripts('/releases/${buildId}/worker.js');\n`; }
export async function verifyHttpObject(response: Response, object: ReleaseObject): Promise<void> {
    if (!response.ok)
        throw new DeploymentError(`Required object failed: ${object.key}`, 4);
    if (response.headers.get('content-type')?.split(';')[0] !== object.contentType)
        throw new DeploymentError(`Incorrect MIME: ${object.key}`, 4);
    if (!response.headers.get('cache-control')?.includes('immutable'))
        throw new DeploymentError(`Missing immutable cache policy: ${object.key}`, 4);
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length !== object.bytes || sha256(body) !== object.sha256)
        throw new DeploymentError(`Decoded length/digest mismatch: ${object.key}`, 4);
}
function walk(root: string, base = root): string[] { return readdirSync(root).flatMap(name => { const full = join(root, name), st = lstatSync(full); if (st.isSymbolicLink())
    throw new DeploymentError('Symlinks are forbidden in release output'); return st.isDirectory() ? walk(full, base) : [full.slice(base.length + 1)]; }); }
export class Deployment {
    constructor(public aws: Aws, public localDir = '.deploy') { }
    get config() { return this.aws.config; }
    get configDigest() { return sha256(JSON.stringify(this.config)); }
    result(status: string, fields: Record<string, unknown> = {}): Record<string, any> { return { status, accountId: this.config.expectedAccountId, region: this.config.region, hostname: this.config.hostname, url: `https://${this.config.hostname}`, ...fields }; }
    async temporary<T>(work: (dir: string) => Promise<T>): Promise<T> { const dir = mkdtempSync(join(tmpdir(), 'sor-deploy-')); try {
        return await work(dir);
    }
    finally {
        rmSync(dir, { recursive: true, force: true });
    } }
    async stack(kind: 'hosting' | 'certificate'): Promise<any> {
        const name = stackName(this.config, kind), region = kind === 'certificate' ? 'us-east-1' : this.config.region;
        // List first: a denied DescribeStacks must never be mistaken for a nonexistent stack.
        const listed = await this.aws.call('cloudformation', 'list-stacks', ['--stack-status-filter', 'CREATE_IN_PROGRESS', 'CREATE_FAILED', 'CREATE_COMPLETE', 'ROLLBACK_IN_PROGRESS', 'ROLLBACK_FAILED', 'ROLLBACK_COMPLETE', 'UPDATE_IN_PROGRESS', 'UPDATE_COMPLETE_CLEANUP_IN_PROGRESS', 'UPDATE_COMPLETE', 'UPDATE_FAILED', 'UPDATE_ROLLBACK_IN_PROGRESS', 'UPDATE_ROLLBACK_FAILED', 'UPDATE_ROLLBACK_COMPLETE_CLEANUP_IN_PROGRESS', 'UPDATE_ROLLBACK_COMPLETE', 'DELETE_IN_PROGRESS', 'DELETE_FAILED', 'REVIEW_IN_PROGRESS'], region);
        if (listed.StackSummaries && !listed.StackSummaries.some((s: any) => s.StackName === name))
            return undefined;
        const result = await this.aws.call('cloudformation', 'describe-stacks', ['--stack-name', name], region);
        const stack = result.Stacks?.[0];
        if (stack && !stack.Tags?.some((t: any) => t.Key === 'Deployment' && t.Value === this.config.deploymentName))
            throw new DeploymentError(`Stack ${name} is not owned by this deployment`);
        return stack;
    }
    async hosting() { const stack = await this.stack('hosting'); if (!stack || !complete(stack))
        throw new DeploymentError('Hosting stack must be ready; inspect status first', 3); return stack; }
    saveReceipt(receipt: Receipt) { mkdirSync(this.localDir, { recursive: true }); const path = resolve(this.localDir, `${receipt.kind}-${randomUUID()}.json`); writeFileSync(path, json(receipt), { mode: 0o600 }); return path; }
    readReceipt(file: string): Receipt { if (!file)
        throw new DeploymentError('A reviewed receipt is required'); const r = JSON.parse(readFileSync(file, 'utf8')) as Receipt; if (r.configDigest !== this.configDigest)
        throw new DeploymentError('Receipt configuration changed; review again'); return r; }
    async assertDnsOwnership(stack?: any) {
        const records = await this.aws.call('route53', 'list-resource-record-sets', ['--hosted-zone-id', this.config.hostedZoneId]);
        const target = output(stack, 'DistributionDomain');
        for (const r of records.ResourceRecordSets ?? []) {
            if (r.Name.toLowerCase().replace(/\.$/, '') !== this.config.hostname)
                continue;
            if (['NS', 'SOA'].includes(r.Type))
                continue; // Existing zone apex metadata is never managed here.
            if (!['A', 'AAAA'].includes(r.Type) || !target || r.AliasTarget?.DNSName?.replace(/\.$/, '') !== target.replace(/\.$/, ''))
                throw new DeploymentError('Hostname already has unowned/conflicting DNS records');
        }
    }
    async changeSet(kind: 'infrastructure' | 'publish' | 'rollback', stack: string, region: string, parameters: any[], template?: string, priorPublication?: string, publicationId?: string) {
        const summary = await this.aws.call('cloudformation', 'list-stacks', [], region);
        const existing = summary.StackSummaries?.find((s: any) => s.StackName === stack && s.StackStatus !== 'DELETE_COMPLETE');
        const args = ['--stack-name', stack, '--change-set-name', `sor-${randomUUID()}`, '--change-set-type', existing ? 'UPDATE' : 'CREATE', '--parameters', JSON.stringify(parameters), '--tags', JSON.stringify([{ Key: 'Deployment', Value: this.config.deploymentName }])];
        if (template)
            args.push('--template-body', `file://${resolve(template)}`);
        else
            args.push('--use-previous-template');
        const created = await this.aws.call('cloudformation', 'create-change-set', args, region);
        let described: any;
        for (let i = 0; i < 15; i++) {
            described = await this.aws.call('cloudformation', 'describe-change-set', ['--change-set-name', created.Id], region);
            if (!['CREATE_PENDING', 'CREATE_IN_PROGRESS'].includes(described.Status))
                break;
            await new Promise(r => setTimeout(r, 1000));
        }
        if (described.Status === 'FAILED' && /didn.t contain changes|No updates/i.test(described.StatusReason ?? '')) {
            await this.aws.call('cloudformation', 'delete-change-set', ['--change-set-name', created.Id], region);
            return this.result('no-change');
        }
        if (described.Status !== 'CREATE_COMPLETE')
            throw new DeploymentError('Change-set review not complete; inspect CloudFormation status', described.Status === 'FAILED' ? 4 : 3);
        if (kind !== 'infrastructure' && (described.Changes ?? []).some((c: any) => c.ResourceChange?.LogicalResourceId !== 'Router' || c.ResourceChange?.Action !== 'Modify' || c.ResourceChange?.Replacement !== 'False'))
            throw new DeploymentError('Publication change set contains unrelated resource changes');
        const receipt: Receipt = { reviewDigest: reviewDigest(described), kind, configDigest: this.configDigest, stack, region, changeSetId: created.Id, templateDigest: template ? sha256(readFileSync(template)) : undefined, priorPublication, publicationId, createdAt: new Date().toISOString() };
        return this.result('reviewed', { reviewFile: this.saveReceipt(receipt), changeSetId: created.Id, changes: described.Changes ?? [], publicationId });
    }
    async review() {
        await this.aws.check();
        const hosting = await this.stack('hosting');
        await this.assertDnsOwnership(hosting);
        const certificate = await this.stack('certificate');
        if (certificate && !complete(certificate))
            throw new DeploymentError('Certificate stack is pending or failed; inspect status', 3);
        if (!certificate)
            return this.changeSet('infrastructure', stackName(this.config, 'certificate'), 'us-east-1', [{ ParameterKey: 'Hostname', ParameterValue: this.config.hostname }, { ParameterKey: 'HostedZoneId', ParameterValue: this.config.hostedZoneId }], 'infra/aws/certificate.template.json');
        const parameters = [['DeploymentName', this.config.deploymentName], ['Hostname', this.config.hostname], ['HostedZoneId', this.config.hostedZoneId], ['CertificateArn', output(certificate, 'CertificateArn')], ['ActiveBuildId', param(hosting, 'ActiveBuildId')], ['ActivePublicationId', param(hosting, 'ActivePublicationId')]].map(([ParameterKey, ParameterValue]) => ({ ParameterKey, ParameterValue }));
        return this.changeSet('infrastructure', stackName(this.config, 'hosting'), this.config.region, parameters, 'infra/aws/hosting.template.json');
    }
    async apply(file: string) {
        const receipt = this.readReceipt(file);
        if (!['infrastructure', 'publish', 'rollback'].includes(receipt.kind) || !receipt.changeSetId)
            throw new DeploymentError('Wrong receipt kind');
        await this.aws.check();
        if (receipt.templateDigest) {
            const template = receipt.stack === stackName(this.config, 'certificate') ? 'infra/aws/certificate.template.json' : 'infra/aws/hosting.template.json';
            if (sha256(readFileSync(template)) !== receipt.templateDigest)
                throw new DeploymentError('Template changed since review');
        }
        let publication: Publication | undefined;
        if (receipt.publicationId) {
            publication = await this.getPublication(receipt.publicationId);
            await this.verifyStaged(publication);
            const stack = await this.hosting();
            const current = param(stack, 'ActivePublicationId');
            if (current !== receipt.priorPublication && current !== receipt.publicationId)
                throw new DeploymentError('Stale review: remote selection changed');
        }
        const change = await this.aws.call('cloudformation', 'describe-change-set', ['--change-set-name', receipt.changeSetId], receipt.region);
        if (!receipt.reviewDigest || receipt.reviewDigest !== reviewDigest(change))
            throw new DeploymentError('Review changed; regenerate receipt before executing');
        if (change.StackName !== receipt.stack && change.StackId?.split('/')[1] !== receipt.stack)
            throw new DeploymentError('Change set does not match reviewed stack');
        if (receipt.publicationId && (change.Changes ?? []).some((c: any) => c.ResourceChange?.LogicalResourceId !== 'Router' || c.ResourceChange?.Action !== 'Modify' || c.ResourceChange?.Replacement !== 'False'))
            throw new DeploymentError('Unrelated change set changes');
        if (change.ExecutionStatus === 'AVAILABLE')
            await this.aws.call('cloudformation', 'execute-change-set', ['--change-set-name', receipt.changeSetId], receipt.region);
        else if (!['EXECUTE_IN_PROGRESS', 'EXECUTE_COMPLETE'].includes(change.ExecutionStatus))
            throw new DeploymentError('Change set cannot execute; review again');
        if (receipt.kind === 'infrastructure')
            await this.aws.call('cloudformation', 'update-termination-protection', ['--stack-name', receipt.stack, '--enable-termination-protection'], receipt.region);
        let stack: any;
        for (let i = 0; i < 15; i++) {
            stack = (await this.aws.call('cloudformation', 'describe-stacks', ['--stack-name', receipt.stack], receipt.region)).Stacks?.[0];
            if (complete(stack) || !/IN_PROGRESS|CLEANUP/.test(stack?.StackStatus ?? ''))
                break;
            await new Promise(r => setTimeout(r, 1000));
        }
        if (!complete(stack))
            return this.result(/IN_PROGRESS|CLEANUP/.test(stack?.StackStatus ?? '') ? 'pending' : 'recovery-required', { publicationId: receipt.publicationId, nextAction: 'Inspect status and resume verification or review restoration; old selection is not assumed unchanged.' });
        if (publication) {
            if (param(stack, 'ActivePublicationId') !== publication.publicationId)
                throw new DeploymentError('Stack did not select intended publication; recovery required', 4);
            return this.verify(publication.publicationId, receipt.kind === 'rollback');
        }
        return this.result('infrastructure-ready', { stack: receipt.stack, nextAction: receipt.region === 'us-east-1' && receipt.stack.endsWith('-certificate') ? 'Review hosting stack next.' : 'Stage and publish a release.' });
    }
    async readObject(bucket: string, key: string): Promise<Buffer> { return this.temporary(async (dir) => { const path = join(dir, 'object'); await this.aws.call('s3api', 'get-object', ['--bucket', bucket, '--key', key, path]); return readFileSync(path); }); }
    async putObject(bucket: string, key: string, body: Buffer, type: string, immutable = true) { return this.temporary(async (dir) => { const path = join(dir, 'object'); writeFileSync(path, body, { mode: 0o600 }); await this.aws.call('s3api', 'put-object', ['--bucket', bucket, '--key', key, '--body', path, '--content-type', type, '--cache-control', immutable ? 'public, max-age=31536000, immutable' : 'no-store', '--if-none-match', '*']); }); }
    async objectExists(bucket: string, key: string) { const result = await this.aws.call('s3api', 'list-objects-v2', ['--bucket', bucket, '--prefix', key]); return result.Contents?.some((o: any) => o.Key === key) ?? false; }
    async uploadImmutable(bucket: string, key: string, body: Buffer, type: string) { if (await this.objectExists(bucket, key)) {
        if (sha256(await this.readObject(bucket, key)) !== sha256(body))
            throw new DeploymentError(`Immutable key collision: ${key}`);
    }
    else
        await this.putObject(bucket, key, body, type); const read = await this.readObject(bucket, key); if (sha256(read) !== sha256(body))
        throw new DeploymentError(`Uploaded digest mismatch: ${key}`, 4); const meta = await this.aws.call('s3api', 'head-object', ['--bucket', bucket, '--key', key]); if (meta.ContentEncoding || meta.ContentType !== type || meta.CacheControl !== 'public, max-age=31536000, immutable')
        throw new DeploymentError(`Incorrect object metadata: ${key}`, 4); }
    async stage(dir: string, build?: string) {
        await this.aws.check();
        const stack = await this.hosting(), bucket = output(stack, 'Bucket');
        let buildId: string, objects: ReleaseObject[] = [], inventoryDigest: string;
        if (build) {
            if (!/^[a-f0-9]{64}$/.test(build))
                throw new DeploymentError('Invalid retained build');
            const prior = await this.findBuild(build);
            buildId = prior.buildId;
            objects = prior.objects.filter(o => o.key.startsWith('releases/'));
            inventoryDigest = prior.inventoryDigest;
            await this.verifyStaged({ ...prior, objects });
        }
        else {
            const audit = auditFoundationBuild(dir);
            buildId = audit.buildId;
            const inventory = JSON.parse(readFileSync(join(dir, `releases/${buildId}/asset-inventory.json`), 'utf8')) as FoundationInventory;
            if (inventory.mode !== 'release')
                throw new DeploymentError('Only audited release builds may be published');
            const prefix = `releases/${buildId}/`;
            if (inventory.entries.some(e => !e.url.startsWith(prefix)) || inventory.entrypoint !== prefix + 'index.html')
                throw new DeploymentError('Inventory must contain only the selected immutable release');
            const paths = walk(dir);
            validateReleasePaths(paths.filter(p => p.startsWith(prefix)), prefix);
            for (const key of paths.filter(p => p.startsWith(prefix))) {
                const body = readFileSync(join(dir, key));
                const type = contentType(key);
                await this.uploadImmutable(bucket, key, body, type);
                objects.push({ key, sha256: sha256(body), bytes: body.length, contentType: type });
            }
            inventoryDigest = sha256(readFileSync(join(dir, prefix, 'asset-inventory.json')));
        }
        const publicationId = `p-${randomUUID()}`, wrapper = Buffer.from(publicationWrapper(buildId, publicationId)), key = `publications/${publicationId}/sw.js`;
        await this.uploadImmutable(bucket, key, wrapper, 'text/javascript');
        objects.push({ key, sha256: sha256(wrapper), bytes: wrapper.length, contentType: 'text/javascript' });
        const publication: Publication = { schemaVersion: 1, publicationId, buildId, previousPublicationId: param(stack, 'ActivePublicationId'), objects, inventoryDigest, configDigest: this.configDigest, createdAt: new Date().toISOString() };
        await this.putObject(bucket, `operations/${publicationId}.json`, Buffer.from(json(publication)), 'application/json', false);
        return this.result('staged', { buildId, publicationId, nextAction: 'Review publication before changing live selection.' });
    }
    async getPublication(publicationId: string): Promise<Publication> {
        id(publicationId);
        const stack = await this.hosting();
        const value = JSON.parse((await this.readObject(output(stack, 'Bucket'), `operations/${publicationId}.json`)).toString());
        if (value.schemaVersion !== 1 || value.publicationId !== publicationId || value.configDigest !== this.configDigest || !Array.isArray(value.objects) || !value.objects.length)
            throw new DeploymentError('Publication record is invalid or configuration changed');
        routingCode(value.buildId, publicationId);
        const keys = new Set();
        for (const o of value.objects) {
            if (typeof o.key !== 'string' || !(o.key.startsWith(`releases/${value.buildId}/`) || o.key === `publications/${publicationId}/sw.js`) || o.key.includes('..') || /[\\%?#]/.test(o.key) || keys.has(o.key) || !/^[a-f0-9]{64}$/.test(o.sha256) || !Number.isSafeInteger(o.bytes) || o.bytes < 0 || o.contentType !== contentType(o.key))
                throw new DeploymentError('Invalid staged object record');
            keys.add(o.key);
        }
        for (const key of [`releases/${value.buildId}/asset-inventory.json`, `releases/${value.buildId}/index.html`, `releases/${value.buildId}/worker.js`, `releases/${value.buildId}/manifest.webmanifest`, `publications/${publicationId}/sw.js`])
            if (!keys.has(key))
                throw new DeploymentError('Incomplete publication record');
        return value;
    }
    async verifyStaged(publication: Publication) { const bucket = output(await this.hosting(), 'Bucket'); for (const o of publication.objects) {
        const body = await this.readObject(bucket, o.key);
        if (body.length !== o.bytes || sha256(body) !== o.sha256)
            throw new DeploymentError(`Staged object changed: ${o.key}`);
        const meta = await this.aws.call('s3api', 'head-object', ['--bucket', bucket, '--key', o.key]);
        if (meta.ContentEncoding || meta.ContentType !== o.contentType || !meta.CacheControl?.includes('immutable'))
            throw new DeploymentError('Staged object metadata changed');
    } }
    async reviewPublish(publicationId: string, rollback = false) {
        await this.aws.check();
        const stack = await this.hosting(), publication = await this.getPublication(publicationId);
        await this.verifyStaged(publication);
        if (publication.previousPublicationId !== param(stack, 'ActivePublicationId'))
            throw new DeploymentError('Stale publication: remote release changed; stage a new publication');
        const parameters = (stack.Parameters ?? []).map((p: any) => ['ActiveBuildId', 'ActivePublicationId'].includes(p.ParameterKey) ? { ParameterKey: p.ParameterKey, ParameterValue: p.ParameterKey === 'ActiveBuildId' ? publication.buildId : publicationId } : { ParameterKey: p.ParameterKey, UsePreviousValue: true });
        return this.changeSet(rollback ? 'rollback' : 'publish', stackName(this.config, 'hosting'), this.config.region, parameters, undefined, param(stack, 'ActivePublicationId'), publicationId);
    }
    async findBuild(buildId: string): Promise<Publication> { const bucket = output(await this.hosting(), 'Bucket'), list = await this.aws.call('s3api', 'list-objects-v2', ['--bucket', bucket, '--prefix', 'operations/']); for (const o of [...(list.Contents ?? [])].reverse()) {
        if (!/^operations\/p-[a-z0-9-]+\.json$/.test(o.Key))
            continue;
        const p = JSON.parse((await this.readObject(bucket, o.Key)).toString());
        if (p.buildId === buildId)
            return this.getPublication(p.publicationId);
    } throw new DeploymentError('Retained build not found'); }
    async status() { await this.aws.check(); const stack = await this.stack('hosting'); return this.result(!stack ? 'pending' : complete(stack) ? param(stack, 'ActiveBuildId') ? 'pending' : 'infrastructure-ready' : 'pending', { stackStatus: stack?.StackStatus ?? 'not-created', buildId: param(stack, 'ActiveBuildId'), publicationId: param(stack, 'ActivePublicationId'), nextAction: 'Run verify for a selected publication; stack state alone is not verified release success.' }); }
    async verify(publicationId: string, restored = false) {
        await this.aws.check();
        const stack = await this.hosting(), p = await this.getPublication(publicationId);
        if (param(stack, 'ActivePublicationId') !== publicationId)
            throw new DeploymentError('Selected publication differs from requested verification');
        const distribution = await this.aws.call('cloudfront', 'get-distribution', ['--id', output(stack, 'DistributionId')]);
        if (distribution.Distribution?.Status !== 'Deployed')
            return this.result('pending', { publicationId, nextAction: 'Wait for CloudFront deployment, then verify again.' });
        await this.temporary(async (dir) => { const file = join(dir, 'function.js'); await this.aws.call('cloudfront', 'get-function', ['--name', output(stack, 'FunctionName'), '--stage', 'LIVE', file]); if (readFileSync(file, 'utf8') !== routingCode(p.buildId, p.publicationId))
            throw new DeploymentError('LIVE function does not match expected publication', 3); });
        const origin = `https://${this.config.hostname}`, fetcher = (url: string, init: RequestInit = {}) => fetch(url, { ...init, signal: AbortSignal.timeout(120000) });
        const redirect = await fetcher(`http://${this.config.hostname}/`, { redirect: 'manual' });
        if (![301, 302, 307, 308].includes(redirect.status) || !redirect.headers.get('location')?.startsWith(origin + '/'))
            throw new DeploymentError('HTTP does not redirect to expected HTTPS hostname', 4);
        for (const [alias, key] of [['/', `releases/${p.buildId}/index.html`], ['/sw.js', `publications/${p.publicationId}/sw.js`], ['/manifest.webmanifest', `releases/${p.buildId}/manifest.webmanifest`]]) {
            const response = await fetcher(origin + alias, { cache: 'no-store' }), object = p.objects.find(o => o.key === key)!;
            if (!response.ok || !response.headers.get('cache-control')?.includes('no-store') || response.headers.get('content-type')?.split(';')[0] !== object.contentType || sha256(Buffer.from(await response.arrayBuffer())) !== object.sha256)
                throw new DeploymentError(`Root alias not ready: ${alias}`, 3);
        }
        for (const object of p.objects)
            await verifyHttpObject(await fetcher(origin + '/' + object.key), object);
        for (const path of ['/releases/missing-resource.pck', `/operations/${p.publicationId}.json`]) {
            const r = await fetcher(origin + path);
            if (![403, 404].includes(r.status))
                throw new DeploymentError('Missing/private object unexpectedly accessible', 4);
        }
        const smoke = spawnSync('bun', ['run', 'test:e2e:deploy', '--', '--grep', 'hosted'], { env: { ...process.env, SOR_DEPLOY_URL: origin }, stdio: 'pipe', timeout: 240000 });
        if (smoke.status !== 0)
            throw new DeploymentError('Hosted browser smoke failed; inspect browser prerequisites and rerun the read-only smoke command', 4);
        return this.result(restored ? 'verified-restored' : 'verified', { buildId: p.buildId, publicationId, previousPublicationId: p.previousPublicationId });
    }
    async reviewRemove() { await this.aws.check(); const hosting = await this.stack('hosting'), certificate = await this.stack('certificate'); if (!hosting && !certificate)
        throw new DeploymentError('No owned stacks found'); const resources: any[] = []; for (const [stack, region] of [[hosting, this.config.region], [certificate, 'us-east-1']] as const) {
        if (stack) {
            const listed = await this.aws.call('cloudformation', 'list-stack-resources', ['--stack-name', stack.StackId], region);
            resources.push(...(listed.StackResourceSummaries ?? []));
        }
    } const snapshot = { hostingUpdated: hosting?.LastUpdatedTime ?? hosting?.CreationTime, certificateUpdated: certificate?.LastUpdatedTime ?? certificate?.CreationTime, hostingId: hosting?.StackId, certificateId: certificate?.StackId, bucket: output(hosting, 'Bucket'), publicationId: param(hosting, 'ActivePublicationId'), resources }; return this.result('reviewed', { reviewFile: this.saveReceipt({ kind: 'remove', configDigest: this.configDigest, stack: stackName(this.config, 'hosting'), region: this.config.region, snapshot, createdAt: new Date().toISOString() }), retainedBucket: snapshot.bucket, resources, preserves: ['existing hosted zone', 'unrelated DNS', 'retained release bucket'], nextAction: 'Review owned stack resources before explicit removal; retained storage continues to incur charges.' }); }
    async remove(file: string, hostname: string) {
        if (hostname !== this.config.hostname)
            throw new DeploymentError('Confirm the configured hostname before removal');
        const receipt = this.readReceipt(file);
        if (receipt.kind !== 'remove')
            throw new DeploymentError('Removal receipt required');
        await this.aws.check();
        for (const kind of ['hosting', 'certificate'] as const) {
            const stack = await this.stack(kind);
            if (!stack)
                continue;
            const expected = receipt.snapshot?.[kind === 'hosting' ? 'hostingId' : 'certificateId'];
            if ((stack.LastUpdatedTime ?? stack.CreationTime) !== receipt.snapshot?.[kind === 'hosting' ? 'hostingUpdated' : 'certificateUpdated'])
                throw new DeploymentError('Removal receipt is stale after infrastructure changes');
            if (stack.StackId !== expected || kind === 'hosting' && param(stack, 'ActivePublicationId') !== receipt.snapshot.publicationId)
                throw new DeploymentError('Removal receipt is stale');
            if (stack.StackStatus === 'DELETE_IN_PROGRESS')
                return this.result('pending', { nextAction: 'Wait for deletion and rerun remove with the same receipt.' });
            const region = kind === 'certificate' ? 'us-east-1' : this.config.region;
            await this.aws.call('cloudformation', 'update-termination-protection', ['--stack-name', stack.StackId, '--no-enable-termination-protection'], region);
            await this.aws.call('cloudformation', 'delete-stack', ['--stack-name', stack.StackId], region);
            return this.result('pending', { retainedBucket: receipt.snapshot.bucket, nextAction: 'Wait for stack deletion and rerun remove; certificate removal follows hosting.' });
        }
        return this.result('removed', { retainedBucket: receipt.snapshot.bucket, nextAction: 'Retained bucket is not deleted; charges continue until explicitly purged. Inspect shared certificate validation records manually.' });
    }
    async purge(file: string, bucket: string) {
        const receipt = this.readReceipt(file);
        if (receipt.kind !== 'remove' || !bucket || receipt.snapshot?.bucket !== bucket)
            throw new DeploymentError('Confirm retained bucket from removal receipt');
        await this.aws.check();
        if (await this.stack('hosting') || await this.stack('certificate'))
            throw new DeploymentError('Remove owned stacks before purging retained data');
        const tags = await this.aws.call('s3api', 'get-bucket-tagging', ['--bucket', bucket]);
        if (!tags.TagSet?.some((t: any) => t.Key === 'Deployment' && t.Value === this.config.deploymentName))
            throw new DeploymentError('Bucket ownership does not match deployment');
        const location = await this.aws.call('s3api', 'get-bucket-acl', ['--bucket', bucket, '--expected-bucket-owner', this.config.expectedAccountId]);
        if (!location.Owner)
            throw new DeploymentError('Bucket account ownership could not be verified');
        const versioning = await this.aws.call('s3api', 'get-bucket-versioning', ['--bucket', bucket]);
        if (versioning.Status)
            throw new DeploymentError('Versioned bucket requires a separately reviewed version cleanup');
        const objects = await this.aws.call('s3api', 'list-objects-v2', ['--bucket', bucket]);
        for (let i = 0; i < (objects.Contents ?? []).length; i += 1000) {
            const batch = objects.Contents.slice(i, i + 1000).map((o: any) => ({ Key: o.Key }));
            const result = await this.aws.call('s3api', 'delete-objects', ['--bucket', bucket, '--delete', JSON.stringify({ Objects: batch, Quiet: true })]);
            if (result.Errors?.length)
                throw new DeploymentError('Bucket purge incomplete; inspect object permissions', 4);
        }
        await this.aws.call('s3api', 'delete-bucket', ['--bucket', bucket]);
        return this.result('removed', { purgedBucket: bucket });
    }
    async execute(command: string, args: Record<string, string>): Promise<any> {
        const required: Record<string,string[]> = {apply:['review'],publish:['review'],rollback:['review'],verify:['publication'],'review-publish':['publication'],'review-rollback':['build'],remove:['review','confirm-hostname'],'purge-retained':['review','confirm-bucket']};
        for (const field of required[command] ?? []) if (!args[field]) throw new DeploymentError(`Missing required --${field}`);
        switch (command) {
            case 'check':
                await this.aws.check();
                await this.assertDnsOwnership(await this.stack('hosting'));
                return this.result('verified', { nextAction: 'Review infrastructure; permissions are verified only as operations execute.' });
            case 'review': return this.review();
            case 'apply':
            case 'publish':
            case 'rollback': {
                const receipt = this.readReceipt(args.review!);
                const expected = command === 'apply' ? 'infrastructure' : command;
                if (receipt.kind !== expected)
                    throw new DeploymentError('Receipt kind does not match command');
                return this.apply(args.review!);
            }
            case 'stage': return this.stage(args.dir ?? 'dist');
            case 'review-publish': return this.reviewPublish(args.publication!);
            case 'status': return this.status();
            case 'verify': return this.verify(args.publication!);
            case 'review-rollback': {
                await this.aws.check();
                const staged = await this.stage('', args.build!);
                return this.reviewPublish(staged.publicationId as string, true);
            }
            case 'review-remove': return this.reviewRemove();
            case 'remove': return this.remove(args.review!, args['confirm-hostname']!);
            case 'purge-retained': return this.purge(args.review!, args['confirm-bucket']!);
            default: throw new DeploymentError('Unknown deployment command');
        }
    }
}
export function validateReleasePaths(paths: string[], prefix: string): void {
    const allowed = /^(?:index\.html|manifest\.webmanifest|worker\.js|browser\.js|asset-inventory\.json|sor\.(?:js|wasm|pck|audio(?:\.position)?\.worklet\.js)|content-\d+\.pck|assets\/icons\/(?:icon(?:-192|-512|-maskable|-maskable-512)?|apple-touch-icon)\.(?:png|svg))$/;
    for (const key of paths)
        if (!key.startsWith(prefix) || !allowed.test(key.slice(prefix.length)))
            throw new DeploymentError(`Release path is outside the production allowlist: ${key}`);
}
