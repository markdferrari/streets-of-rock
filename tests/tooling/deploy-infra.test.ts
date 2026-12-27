import { describe, it, expect } from 'vitest';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { routingCode } from '../../scripts/deploy/infra';
const a = 'a'.repeat(64);
describe('release routing at viewer request', () => {
    const route = (uri: string, build = a, pub = 'publication-a') => runInNewContext(routingCode(build, pub) + ';handler({request:{uri:' + JSON.stringify(uri) + ',querystring:{test:{value:"1"}}}})');
    it('pins only root entrypoints and preserves request parameters', () => {
        for (const [uri, target] of [['/', `/releases/${a}/index.html`], ['/index.html', `/releases/${a}/index.html`], ['/manifest.webmanifest', `/releases/${a}/manifest.webmanifest`], ['/sw.js', '/publications/publication-a/sw.js']]) {
            const result = route(uri);
            expect(result.uri).toBe(target);
            expect(result.querystring.test.value).toBe('1');
        }
        expect(route('/releases/old/data.pck').uri).toBe('/releases/old/data.pck');
        expect(route('/missing').uri).toBe('/missing');
    });
    it('returns a clear 503 until a release is published', () => expect(route('/', '', '').statusCode).toBe(503));
    it('rejects identifiers that could inject paths or code', () => expect(() => routingCode('../bad', 'bad')).toThrow());
});
it('declares private origin, retained storage and isolated cache behavior', () => {
    const template = JSON.parse(readFileSync('infra/aws/hosting.template.json', 'utf8')), r = template.Resources;
    expect(r.ReleaseBucket.DeletionPolicy).toBe('Retain');
    expect(r.ReleaseBucket.Properties.PublicAccessBlockConfiguration.BlockPublicPolicy).toBe(true);
    expect(r.RootCache.Properties.CachePolicyConfig).toMatchObject({ MinTTL: 0, DefaultTTL: 0, MaxTTL: 0 });
    expect(r.RootHeaders.Properties.ResponseHeadersPolicyConfig.CustomHeadersConfig.Items).toContainEqual({ Header: 'Cache-Control', Value: 'no-store', Override: true });
    expect(JSON.stringify(r.BucketPolicy)).not.toContain('operations/*');
    expect(r.Router.Properties.AutoPublish).toBe(true);
    expect(JSON.stringify(template)).not.toContain('AWS::Route53::HostedZone');
});
