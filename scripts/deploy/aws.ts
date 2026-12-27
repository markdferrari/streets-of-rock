import { spawn } from 'node:child_process';
import type { DeploymentConfig } from './config';
export type Runner = (args: string[], input?: string) => Promise<string>;
export class DeploymentError extends Error {
    constructor(message: string, public code = 2) { super(message); }
}
export const runner: Runner = (args, input) => new Promise((resolve, reject) => {
    const child = spawn('aws', args, { stdio: ['pipe', 'pipe', 'pipe'], env: { ...process.env, AWS_PAGER: '' } });
    let output = '', diagnostic = '';
    child.stdout.on('data', data => { output += data; });
    child.stderr.on('data', data => { if (diagnostic.length < 8192)
        diagnostic += data; });
    child.on('error', () => reject(new Error('AWS CLI unavailable')));
    child.on('close', code => code === 0 ? resolve(output) : reject(Object.assign(new Error('AWS CLI operation failed'), { awsCode: diagnostic.match(/An error occurred \(([A-Za-z0-9]+)\)/)?.[1] })));
    child.stdin.end(input);
});
export class Aws {
    constructor(public config: DeploymentConfig, public run: Runner = runner, public environment: NodeJS.ProcessEnv = process.env) { }
    async call(service: string, operation: string, args: string[] = [], region = this.config.region): Promise<any> {
        try {
            const out = await this.run([service, operation, ...args, '--profile', this.config.profile, '--region', region, '--output', 'json', '--no-cli-pager']);
            return out.trim() ? JSON.parse(out) : {};
        }
        catch (error) {
            const raw = (error as {
                awsCode?: string;
            }).awsCode;
            const code = raw && /^[A-Za-z0-9]+$/.test(raw) ? ` (${raw})` : '';
            throw new DeploymentError(`AWS ${service} ${operation} failed${code}; check profile, permissions and operation status.`, 4);
        }
    }
    async check(): Promise<void> {
        if (['AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN', 'AWS_ENDPOINT_URL', 'AWS_ENDPOINT_URL_S3', 'AWS_ENDPOINT_URL_CLOUDFORMATION'].some(k => this.environment[k]) || Object.keys(this.environment).some(k => k.startsWith('AWS_ENDPOINT_URL') && this.environment[k]))
            throw new DeploymentError('Remove ambient AWS credential/endpoint overrides; use the configured profile');
        const id = await this.call('sts', 'get-caller-identity');
        if (id.Account !== this.config.expectedAccountId)
            throw new DeploymentError('AWS account does not match expectedAccountId');
        const { HostedZone: zone } = await this.call('route53', 'get-hosted-zone', ['--id', this.config.hostedZoneId]);
        const name = zone?.Name?.replace(/\.$/, '').toLowerCase();
        if (!name || zone.Config?.PrivateZone || !(this.config.hostname === name || this.config.hostname.endsWith('.' + name)))
            throw new DeploymentError('Hosted zone must be public and contain the hostname');
    }
}
