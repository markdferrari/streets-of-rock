import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { injectManifest } from 'workbox-build';
import { sha256 } from '../../../scripts/godot/setup';
import { serveFile } from '../../../scripts/preview';
import { routingCode } from '../../../scripts/deploy/infra';
import { publicationWrapper } from '../../../scripts/deploy/release';
const root = mkdtempSync(join(tmpdir(), 'sor-cloudfront-'));
const buildIds = { a: 'a'.repeat(64), b: 'b'.repeat(64), actual: readdirSync('dist/releases')[0]! };
for (const build of ['a', 'b'] as const) {
    const buildId = buildIds[build], prefix = `releases/${buildId}`;
    mkdirSync(join(root, prefix), { recursive: true });
    const shell = `<!doctype html><title>Release ${build}</title><script>window.fixtureBuild=${JSON.stringify(build)};navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});</script><h1>Release ${build}</h1>`;
    const entries = [{ url: prefix + '/index.html', body: shell }, { url: prefix + '/data.txt', body: 'payload-' + build }].map(e => { writeFileSync(join(root, e.url), e.body); return { url: e.url, bytes: Buffer.byteLength(e.body), sha256: sha256(e.body), category: 'content' as const }; });
    const inventory = { schemaVersion: 1, buildId, mode: 'release', engine: { version: '4.7.2', templateSha256: 'c'.repeat(64) }, entrypoint: prefix + '/index.html', packMountOrder: [], entries };
    const inventoryUrl = prefix + '/asset-inventory.json', body = JSON.stringify(inventory);
    writeFileSync(join(root, inventoryUrl), body);
    const config = { inventory, inventoryUrl, inventoryDigest: sha256(body) }, bundled = join(root, build + '-worker.js');
    const result = spawnSync('bun', ['build', 'web/sw.ts', '--target', 'browser', '--format', 'iife', '--outfile', bundled, '--define', `__SOR_RELEASE__=${JSON.stringify(config)}`], { encoding: 'utf8' });
    if (result.status)
        throw Error('Fixture worker compilation failed');
    await injectManifest({ swSrc: bundled, swDest: join(root, prefix, 'worker.js'), globDirectory: root, globPatterns: [], additionalManifestEntries: [...entries.map(e => ({ url: e.url, revision: e.sha256 })), { url: inventoryUrl, revision: sha256(body) }] });
}
const publications = new Map<string, string>([['p-actual', buildIds.actual]]);
let selection: {
    build: keyof typeof buildIds;
    publication: string;
} = { build: 'actual', publication: 'p-actual' };
const server = createServer(async (request, response) => {
    try {
        const url = new URL(request.url ?? '/', 'http://localhost');
        if (url.pathname === '/__fixture/select' && request.method === 'POST') {
            let body = '';
            for await (const chunk of request)
                body += chunk;
            const data = JSON.parse(body);
            if (!['a', 'b', 'actual'].includes(data.build))
                throw Error('Invalid build');
            routingCode(buildIds[data.build as keyof typeof buildIds], data.publication);
            publications.set(data.publication, buildIds[(data.workerBuild ?? data.build) as keyof typeof buildIds]);
            selection = data;
            response.writeHead(200).end('{}');
            return;
        }
        const rewritten = runInNewContext(routingCode(buildIds[selection.build], selection.publication) + ';handler(event)', { event: { request: { uri: url.pathname } } });
        if (url.pathname === '/sw.js' || rewritten.uri.startsWith('/publications/')) {
            const pub = rewritten.uri.split('/')[2]!, build = publications.get(pub);
            if (!build) {
                response.writeHead(404).end();
                return;
            }
            response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': url.pathname === '/sw.js' ? 'no-store' : 'public, max-age=31536000, immutable' }).end(publicationWrapper(build, pub));
            return;
        }
        const dir = rewritten.uri.startsWith('/releases/' + buildIds.actual + '/') ? 'dist' : root;
        const file = serveFile(dir, rewritten.uri + url.search, request.headers['accept-encoding']);
        if (!url.pathname.startsWith('/releases/') && !url.pathname.startsWith('/publications/'))
            file.headers['Cache-Control'] = 'no-store';
        response.writeHead(file.status, file.headers).end(file.body);
    }
    catch {
        response.writeHead(400).end('Invalid fixture request');
    }
});
server.listen(4183, '127.0.0.1');
const close = () => server.close(() => { rmSync(root, { recursive: true, force: true }); process.exit(0); });
process.on('SIGTERM', close);
process.on('SIGINT', close);
