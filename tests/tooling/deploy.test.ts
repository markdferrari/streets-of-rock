import { describe, it, expect, vi } from 'vitest';
import { validateConfig } from '../../scripts/deploy/config';
import { Aws } from '../../scripts/deploy/aws';
export const config = { schemaVersion: 1 as const, deploymentName: 'sor', expectedAccountId: '123456789012', profile: 'sor', region: 'eu-west-2', hostedZoneId: 'Z123', hostname: 'game.example.com' };
describe('deployment account boundary', () => {
    for (const change of [{ expectedAccountId: '123' }, { profile: '' }, { hostname: 'https://game.example.com' }, { hostname: 'bad/example.com' }, { region: '' }, { schemaVersion: 2 }, { accessKey: 'do-not-accept' }, { deploymentName: '../bad' }])
        it(`rejects invalid config ${Object.keys(change)[0]}`, () => expect(() => validateConfig({ ...config, ...change })).toThrow());
    it('normalizes DNS and accepts explicit nonsecret configuration', () => expect(validateConfig({ ...config, hostname: 'GAME.EXAMPLE.COM.' }).hostname).toBe('game.example.com'));
    it('pins profile, region and output without a shell', async () => { const run = vi.fn(async (_args: string[]) => '{"Account":"123456789012"}'); await new Aws(config, run).call('sts', 'get-caller-identity'); expect(run.mock.calls[0]?.[0]).toEqual(expect.arrayContaining(['--profile', 'sor', '--region', 'eu-west-2', '--output', 'json', '--no-cli-pager'])); });
    it('rejects wrong account before zone calls', async () => { const run = vi.fn(async () => '{"Account":"000000000000"}'); await expect(new Aws(config, run).check()).rejects.toThrow(/account/i); expect(run).toHaveBeenCalledTimes(1); });
    it('rejects ambient key overrides before subprocess execution', async () => { const run = vi.fn(); await expect(new Aws(config, run, { AWS_ACCESS_KEY_ID: 'fixture' }).check()).rejects.toThrow(/ambient/i); expect(run).not.toHaveBeenCalled(); });
    it('rejects private or non-ancestor zones', async () => { for (const zone of [{ Name: 'example.com.', Config: { PrivateZone: true } }, { Name: 'other.example.', Config: { PrivateZone: false } }]) {
        const run = vi.fn(async (args: string[]) => args[0] === 'sts' ? JSON.stringify({ Account: config.expectedAccountId }) : JSON.stringify({ HostedZone: zone }));
        await expect(new Aws(config, run).check()).rejects.toThrow(/zone/i);
    } });
    it('never echoes AWS stderr secrets', async () => { const run = vi.fn(async () => { throw new Error('AKIA-EXAMPLE fixture secret'); }); await expect(new Aws(config, run).call('sts', 'get-caller-identity')).rejects.toThrow(/^AWS sts get-caller-identity failed/); });
});
import { Deployment } from '../../scripts/deploy/release';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256 } from '../../scripts/godot/setup';
describe('reviewed operations', () => {
    const stack = { StackName: 'sor-hosting', StackStatus: 'UPDATE_COMPLETE', Parameters: [{ ParameterKey: 'ActiveBuildId', ParameterValue: 'a'.repeat(64) }, { ParameterKey: 'ActivePublicationId', ParameterValue: 'pub-a' }], Tags: [{ Key: 'Deployment', Value: 'sor' }], Outputs: [{ OutputKey: 'Bucket', OutputValue: 'owned-bucket' }, { OutputKey: 'DistributionId', OutputValue: 'D1' }, { OutputKey: 'FunctionName', OutputValue: 'sor-hosting-router' }] };
    function fixture(respond?: (args: string[]) => any) { const calls: string[][] = []; const aws = new Aws(config, async (args) => { calls.push(args); const custom = respond?.(args); if (custom !== undefined)
        return JSON.stringify(custom); if (args[0] === 'sts')
        return JSON.stringify({ Account: config.expectedAccountId }); if (args[1] === 'get-hosted-zone')
        return JSON.stringify({ HostedZone: { Name: 'example.com.', Config: { PrivateZone: false } } }); if (args[1] === 'list-stacks')
        return JSON.stringify({ StackSummaries: [{ StackName: 'sor-hosting', StackStatus: 'UPDATE_COMPLETE' }] }); if (args[1] === 'describe-stacks')
        return JSON.stringify({ Stacks: [stack] }); throw Error('Unexpected AWS invocation'); }, {}); const dir = mkdtempSync(join(tmpdir(), 'sor-review-')); return { dep: new Deployment(aws, dir), calls, dir }; }
    it('refuses a changed config receipt without executing a change set', async () => { const f = fixture(); try {
        const receipt = join(f.dir, 'review.json');
        writeFileSync(receipt, JSON.stringify({ kind: 'publish', configDigest: 'wrong', changeSetId: 'CS1' }));
        await expect(f.dep.apply(receipt)).rejects.toThrow(/receipt|configuration/i);
        expect(f.calls.some(x => x[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('refuses unknown commands before any AWS call', async () => { const f = fixture(); try {
        await expect(f.dep.execute('typo', {})).rejects.toThrow(/command/i);
        expect(f.calls).toHaveLength(0);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('identifies the actual live selection instead of a local receipt', async () => { const f = fixture(); try {
        const result = await f.dep.status();
        expect(result).toMatchObject({ buildId: 'a'.repeat(64), publicationId: 'pub-a' });
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('rejects publication with changed staged bytes before creating change set', async () => { const f = fixture(args => args[1] === 'get-object' ? {} : undefined); try {
        await expect(f.dep.reviewPublish('missing-publication')).rejects.toThrow();
        expect(f.calls.some(x => x[1] === 'create-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('requires matching hostname confirmation before removal', async () => { const f = fixture(); try {
        await expect(f.dep.execute('remove', { 'confirm-hostname': 'other.example.com' })).rejects.toThrow(/confirm|receipt/i);
        expect(f.calls.some(x => x[1] === 'delete-stack')).toBe(false);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
});
describe('publication and removal safety', () => {
    function fixture() { const calls: string[][] = []; const stack = { StackId: 'arn:stack/sor-hosting/id', StackName: 'sor-hosting', StackStatus: 'UPDATE_COMPLETE', Parameters: [{ ParameterKey: 'ActiveBuildId', ParameterValue: 'a'.repeat(64) }, { ParameterKey: 'ActivePublicationId', ParameterValue: 'p-new' }], Tags: [{ Key: 'Deployment', Value: 'sor' }], Outputs: [{ OutputKey: 'Bucket', OutputValue: 'bucket' }] }; const run = vi.fn(async (args: string[]) => { calls.push(args); if (args[0] === 'sts')
        return JSON.stringify({ Account: config.expectedAccountId }); if (args[1] === 'get-hosted-zone')
        return JSON.stringify({ HostedZone: { Name: 'example.com.', Config: { PrivateZone: false } } }); if (args[1] === 'list-stacks')
        return JSON.stringify({ StackSummaries: [{ StackName: stack.StackName }] }); if (args[1] === 'describe-stacks')
        return JSON.stringify({ Stacks: [stack] }); if (args[1] === 'list-stack-resources')
        return JSON.stringify({ StackResourceSummaries: [{ LogicalResourceId: 'ReleaseBucket', PhysicalResourceId: 'bucket', ResourceType: 'AWS::S3::Bucket' }] }); throw Error('Unexpected operation'); }); return { dep: new Deployment(new Aws(config, run, {}), mkdtempSync(join(tmpdir(), 'sor-failure-'))), calls, run, stack }; }
    it('rejects a publication staged against a superseded selection', async () => { const f = fixture(); try {
        vi.spyOn(f.dep, 'getPublication').mockResolvedValue({ previousPublicationId: 'p-old' } as any);
        vi.spyOn(f.dep, 'verifyStaged').mockResolvedValue();
        await expect(f.dep.reviewPublish('p-target')).rejects.toThrow(/stale/i);
        expect(f.calls.some(x => x[1] === 'create-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dep.localDir, { recursive: true, force: true });
    } });
    it('keeps live routing untouched on incomplete staging verification', async () => { const f = fixture(); try {
        vi.spyOn(f.dep, 'getPublication').mockResolvedValue({ previousPublicationId: 'p-new' } as any);
        vi.spyOn(f.dep, 'verifyStaged').mockRejectedValue(new Error('Staged object changed'));
        await expect(f.dep.reviewPublish('p-target')).rejects.toThrow(/Staged object changed/);
        expect(f.calls.some(x => x[1] === 'create-change-set' || x[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dep.localDir, { recursive: true, force: true });
    } });
    it('lists owned resources in the removal review without deleting them', async () => { const f = fixture(); try {
        const result = await f.dep.reviewRemove();
        expect(result.resources).toEqual(expect.arrayContaining([expect.objectContaining({ LogicalResourceId: 'ReleaseBucket' })]));
        expect(f.calls.some(x => x[1] === 'delete-stack' || x[1] === 'delete-objects')).toBe(false);
    }
    finally {
        rmSync(f.dep.localDir, { recursive: true, force: true });
    } });
    it('rejects a publication command with an infrastructure receipt', async () => { const f = fixture(); try {
        const receipt = join(f.dep.localDir, 'infra.json');
        writeFileSync(receipt, JSON.stringify({ kind: 'infrastructure', configDigest: f.dep.configDigest }));
        await expect(f.dep.execute('publish', { review: receipt })).rejects.toThrow(/kind|publication/i);
        expect(f.calls.some(x => x[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dep.localDir, { recursive: true, force: true });
    } });
    it('refuses retained bucket purge without explicit matching confirmation', async () => { const f = fixture(); try {
        const file = join(f.dep.localDir, 'remove.json');
        writeFileSync(file, JSON.stringify({ kind: 'remove', configDigest: f.dep.configDigest, snapshot: { bucket: 'owned' } }));
        await expect(f.dep.purge(file, 'different')).rejects.toThrow(/confirm/i);
        expect(f.calls).toHaveLength(0);
    }
    finally {
        rmSync(f.dep.localDir, { recursive: true, force: true });
    } });
});
describe('immutable object staging', () => {
    function storage() { const objects = new Map<string, {
        body: Buffer;
        type: string;
        cache: string;
    }>(); const calls: string[][] = []; const run = vi.fn(async (args: string[]) => { calls.push(args); const flag = (name: string) => args[args.indexOf(name) + 1]!; const key = flag('--key'); if (args[1] === 'list-objects-v2')
        return JSON.stringify({ Contents: [...objects.keys()].filter(k => k.startsWith(flag('--prefix'))).map(Key => ({ Key })) }); if (args[1] === 'put-object') {
        if (objects.has(key))
            throw Error('PreconditionFailed');
        expect(flag('--if-none-match')).toBe('*');
        objects.set(key, { body: readFileSync(flag('--body')), type: flag('--content-type'), cache: flag('--cache-control') });
        return '{}';
    } if (args[1] === 'get-object') {
        const object = objects.get(key);
        if (!object)
            throw Error('NoSuchKey');
        writeFileSync(args[args.indexOf('--key') + 2]!, object.body);
        return '{}';
    } if (args[1] === 'head-object') {
        const object = objects.get(key)!;
        return JSON.stringify({ ContentType: object.type, CacheControl: object.cache });
    } throw Error('Unexpected operation'); }); return { dep: new Deployment(new Aws(config, run, {})), objects, calls }; }
    it('reads back uploaded bytes and reuses identical objects without overwrite', async () => { const f = storage(); const key = 'releases/a/browser.js'; await f.dep.uploadImmutable('bucket', key, Buffer.from('payload'), 'text/javascript'); await f.dep.uploadImmutable('bucket', key, Buffer.from('payload'), 'text/javascript'); expect(f.calls.filter(a => a[1] === 'put-object')).toHaveLength(1); expect(f.calls.filter(a => a[1] === 'get-object')).toHaveLength(3); });
    it('rejects different bytes at an existing immutable key without a write', async () => { const f = storage(); f.objects.set('releases/a/file.js', { body: Buffer.from('old'), type: 'text/javascript', cache: 'public, max-age=31536000, immutable' }); await expect(f.dep.uploadImmutable('bucket', 'releases/a/file.js', Buffer.from('new'), 'text/javascript')).rejects.toThrow(/collision/i); expect(f.calls.some(a => a[1] === 'put-object')).toBe(false); });
    it('rejects metadata drift even for matching object bytes', async () => { const f = storage(); f.objects.set('releases/a/file.js', { body: Buffer.from('data'), type: 'text/html', cache: 'no-cache' }); await expect(f.dep.uploadImmutable('bucket', 'releases/a/file.js', Buffer.from('data'), 'text/javascript')).rejects.toThrow(/metadata/i); });
});
describe('infrastructure orchestration', () => {
    function scenario(noChange = false) { const calls: string[][] = []; let changeStack = ''; const run = vi.fn(async (args: string[]) => { calls.push(args); const op = args[1], flag = (name: string) => args[args.indexOf(name) + 1]; if (args[0] === 'sts')
        return JSON.stringify({ Account: config.expectedAccountId }); if (op === 'get-hosted-zone')
        return JSON.stringify({ HostedZone: { Name: 'example.com.', Config: { PrivateZone: false } } }); if (op === 'list-stacks')
        return JSON.stringify({ StackSummaries: [] }); if (op === 'list-resource-record-sets')
        return JSON.stringify({ ResourceRecordSets: [] }); if (op === 'create-change-set') {
        changeStack = flag('--stack-name')!;
        return JSON.stringify({ Id: 'change-set-1' });
    } if (op === 'describe-change-set')
        return JSON.stringify({ StackName: changeStack, Status: noChange ? 'FAILED' : 'CREATE_COMPLETE', StatusReason: noChange ? "The submitted information didn't contain changes." : '', ExecutionStatus: 'AVAILABLE', Changes: [] }); if (op === 'delete-change-set')
        return '{}'; throw Error('Unexpected operation'); }); const dir = mkdtempSync(join(tmpdir(), 'sor-infra-')); return { dep: new Deployment(new Aws(config, run, {}), dir), calls, dir }; }
    it('reviews the certificate in us-east-1 before creating hosting', async () => { const f = scenario(); try {
        const reviewed = await f.dep.review();
        expect(reviewed.status).toBe('reviewed');
        const change = f.calls.find(a => a[1] === 'create-change-set')!;
        expect(change[change.indexOf('--stack-name') + 1]).toBe('sor-certificate');
        expect(change[change.indexOf('--region') + 1]).toBe('us-east-1');
        expect(f.calls.some(a => a[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('reports a repeated no-change review without executing or retaining a useless change set', async () => { const f = scenario(true); try {
        expect((await f.dep.review()).status).toBe('no-change');
        expect(f.calls.some(a => a[1] === 'delete-change-set')).toBe(true);
        expect(f.calls.some(a => a[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(f.dir, { recursive: true, force: true });
    } });
    it('reports failed stack creation as recovery-required, never verified', async () => { const dir = mkdtempSync(join(tmpdir(), 'sor-apply-')); const calls: string[][] = []; const run = vi.fn(async (args: string[]) => { calls.push(args); if (args[0] === 'sts')
        return JSON.stringify({ Account: config.expectedAccountId }); if (args[1] === 'get-hosted-zone')
        return JSON.stringify({ HostedZone: { Name: 'example.com.', Config: { PrivateZone: false } } }); if (args[1] === 'describe-change-set')
        return JSON.stringify({ StackName: 'sor-certificate', ExecutionStatus: 'AVAILABLE' }); if (args[1] === 'execute-change-set' || args[1] === 'update-termination-protection')
        return '{}'; if (args[1] === 'describe-stacks')
        return JSON.stringify({ Stacks: [{ StackStatus: 'ROLLBACK_COMPLETE' }] }); throw Error('Unexpected operation'); }); const dep = new Deployment(new Aws(config, run, {}), dir); try {
        const file = join(dir, 'review.json');
        writeFileSync(file, JSON.stringify({ kind: 'infrastructure', configDigest: dep.configDigest, stack: 'sor-certificate', region: 'us-east-1', changeSetId: 'CS1', reviewDigest: sha256('{}') }));
        expect((await dep.apply(file)).status).toBe('recovery-required');
    }
    finally {
        rmSync(dir, { recursive: true, force: true });
    } });
});
it('rejects per-service endpoint overrides before trusting caller identity', async () => { const run = vi.fn(); await expect(new Aws(config, run, { AWS_ENDPOINT_URL_STS: 'http://fixture.invalid' }).check()).rejects.toThrow(/ambient/i); expect(run).not.toHaveBeenCalled(); });
it('rejects a remote change set whose parameters no longer match the reviewed receipt', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sor-bound-review-'));
    const aws = new Aws(config, async () => '{}', {});
    vi.spyOn(aws, 'check').mockResolvedValue();
    const call = vi.spyOn(aws, 'call').mockResolvedValue({ StackName: 'sor-hosting', ExecutionStatus: 'AVAILABLE', Parameters: [{ ParameterKey: 'Hostname', ParameterValue: 'changed.example.com' }], Changes: [] });
    const dep = new Deployment(aws, dir);
    try {
        const file = join(dir, 'review.json');
        writeFileSync(file, JSON.stringify({ kind: 'infrastructure', configDigest: dep.configDigest, stack: 'sor-hosting', region: 'eu-west-2', changeSetId: 'CS1', reviewDigest: sha256(JSON.stringify({ Parameters: [{ ParameterKey: 'Hostname', ParameterValue: config.hostname }], Changes: [] })) }));
        await expect(dep.apply(file)).rejects.toThrow(/review.*changed/i);
        expect(call.mock.calls.some(a => a[1] === 'execute-change-set')).toBe(false);
    }
    finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

it('rejects missing operation arguments before reading AWS state',async()=>{const run=vi.fn();const dep=new Deployment(new Aws(config,run,{}));for(const command of ['publish','verify','review-publish','review-rollback','remove','purge-retained'])await expect(dep.execute(command,{})).rejects.toThrow(/required|missing/i);expect(run).not.toHaveBeenCalled();});
