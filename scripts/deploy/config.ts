import { readFileSync } from 'node:fs';
export interface DeploymentConfig {
    schemaVersion: 1;
    deploymentName: string;
    expectedAccountId: string;
    profile: string;
    region: string;
    hostedZoneId: string;
    hostname: string;
}
export function validateConfig(value: unknown): DeploymentConfig {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Configuration must be an object');
    const v = value as Record<string, unknown>, keys = ['schemaVersion', 'deploymentName', 'expectedAccountId', 'profile', 'region', 'hostedZoneId', 'hostname'];
    if (Object.keys(v).some(k => !keys.includes(k)) || keys.some(k => v[k] === undefined))
        throw new Error('Only documented nonsecret configuration fields are allowed');
    if (v.schemaVersion !== 1 || !/^\d{12}$/.test(String(v.expectedAccountId)))
        throw new Error('Invalid schema or expected account');
    for (const k of keys.filter(k => k !== 'schemaVersion'))
        if (typeof v[k] !== 'string' || !(v[k] as string).trim())
            throw new Error(`Missing ${k}`);
    if (!/^[a-zA-Z][a-zA-Z0-9-]{0,90}$/.test(v.deploymentName as string) || !/^[\w-]+$/.test(v.profile as string) || !/^[a-z]{2}(?:-[a-z]+)+-\d$/.test(v.region as string) || !/^Z[A-Z0-9]+$/.test(v.hostedZoneId as string))
        throw new Error('Invalid deployment name, profile, region or hostedZoneId');
    const hostname = (v.hostname as string).toLowerCase().replace(/\.$/, '');
    if (hostname.length > 253 || !hostname.includes('.') || hostname.split('.').some(x => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))
        throw new Error('Invalid hostname');
    return { ...v, hostname } as unknown as DeploymentConfig;
}
export function loadConfig(file: string) { return validateConfig(JSON.parse(readFileSync(file, 'utf8'))); }
export const stackName = (c: DeploymentConfig, kind: 'certificate' | 'hosting') => `${c.deploymentName}-${kind}`;
