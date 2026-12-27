import { it, expect } from 'vitest';
import { verifyHttpObject, publicationWrapper } from '../../scripts/deploy/release';
import { sha256 } from '../../scripts/godot/setup';
it('verifies decoded bytes rather than compressed Content-Length', async () => {
    const body = Buffer.from('decoded payload'), object = { key: 'releases/a/data.wasm', sha256: sha256(body), bytes: body.length, contentType: 'application/wasm' };
    await expect(verifyHttpObject(new Response(body, { headers: { 'content-type': 'application/wasm', 'content-length': '3', 'content-encoding': 'gzip', 'cache-control': 'public, max-age=31536000, immutable' } }), object)).resolves.toBeUndefined();
    for (const response of [new Response('wrong', { headers: { 'content-type': 'application/wasm' } }), new Response(body, { headers: { 'content-type': 'text/html' } }), new Response(body, { status: 404 })])
        await expect(verifyHttpObject(response, object)).rejects.toThrow();
});
it('requires immutable caching on release files', async () => { const body = 'payload'; await expect(verifyHttpObject(new Response(body, { headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' } }), { key: 'releases/a/browser.js', sha256: sha256(body), bytes: body.length, contentType: 'text/javascript' })).rejects.toThrow(/cache/i); });
it('makes rollback worker bytes different even for the same build', () => { const a = 'a'.repeat(64); expect(publicationWrapper(a, 'p-a')).not.toBe(publicationWrapper(a, 'p-rollback')); expect(publicationWrapper(a, 'p-a')).toContain(`/releases/${a}/worker.js`); expect(() => publicationWrapper('../bad', 'p')).toThrow(); });
import { validateReleasePaths } from '../../scripts/deploy/release';
it('rejects inventoried credentials and unknown files, not only unlisted extras', () => { const prefix = 'releases/' + 'a'.repeat(64) + '/'; expect(() => validateReleasePaths([prefix + 'sor.pck', prefix + 'worker.js', prefix + 'assets/icons/icon-192.png'], prefix)).not.toThrow(); for (const key of ['.env', 'credentials.json', 'source.blend', 'test.js', 'assets/icons/local-config.json'])
    expect(() => validateReleasePaths([prefix + key], prefix)).toThrow(/allowlist|path/i); });
