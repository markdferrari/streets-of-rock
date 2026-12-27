import { loadConfig } from './config';
import { Aws, DeploymentError } from './aws';
import { Deployment } from './release';
export async function main(argv: string[]) {
    const command = argv[0];
    if (!command || command === '--help') {
        console.log('Usage: bun run deploy -- <check|review|apply|stage|review-publish|publish|status|verify|review-rollback|rollback|review-remove|remove|purge-retained> --config .deploy/config.json [--review RECEIPT] [--publication ID] [--build ID] [--dir dist] [--json]');
        return;
    }
    const allowed = ['config', 'review', 'publication', 'build', 'dir', 'confirm-hostname', 'confirm-bucket', 'json'], args: Record<string, string> = {};
    for (let i = 1; i < argv.length; i++) {
        const key = argv[i]!.replace(/^--/, '');
        if (!argv[i]!.startsWith('--') || !allowed.includes(key) || args[key] !== undefined)
            throw new DeploymentError('Unknown or duplicate command option');
        if (key === 'json') {
            args.json = 'true';
            continue;
        }
        const value = argv[++i];
        if (!value || value.startsWith('--'))
            throw new DeploymentError(`Missing --${key} value`);
        args[key] = value;
    }
    const deployment = new Deployment(new Aws(loadConfig(args.config ?? '.deploy/config.json')));
    const result = await deployment.execute(command, args);
    console.log(JSON.stringify({ operation: command, ...result }, null, 2));
    if (result.status === 'pending')
        process.exitCode = 3;
    else if (['failed', 'recovery-required'].includes(result.status))
        process.exitCode = 4;
}
if (import.meta.main) {
    try {
        await main(process.argv.slice(2).filter(x => x !== '--'));
    }
    catch (error) {
        const known = error instanceof DeploymentError;
        console.error(JSON.stringify({ status: 'failed', errorCode: known ? error.code : 2, error: known ? error.message : 'Invalid local configuration/receipt or unavailable local file; check paths and documented prerequisites.' }));
        process.exitCode = known ? error.code : 2;
    }
}
