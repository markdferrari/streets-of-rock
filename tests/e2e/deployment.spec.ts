import { test, expect } from '@playwright/test';
import { enterSelection } from './helpers/godot';
const remote = !!process.env.SOR_DEPLOY_URL;
test(remote ? 'hosted release boots the complete engine' : 'published release boots the complete engine', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await enterSelection(page);
    await expect(page.locator('#boot')).toBeHidden({ timeout: 90000 });
    for (const name of ['Cow', 'Cow', 'Crow', 'Crow']) {
        await page.getByRole('button', { name, exact: true }).focus();
        await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('button', { name: 'Light', exact: true })).toBeEnabled({ timeout: 15000 });
    expect(errors).toEqual([]);
});
test('root headers and immutable delivery are distinct', async ({ request }) => { test.skip(remote, 'Host verification performs full remote inventory checks'); const root = await request.get('/'); expect(root.headers()['cache-control']).toContain('no-store'); const html = await root.text(); const boot = JSON.parse(html.match(/window.SorBoot=(.*?);<\/script>/)![1]!); const inv = await request.get(boot.inventoryUrl); expect(inv.headers()['cache-control']).toContain('immutable'); expect((await request.get('/missing.pck')).status()).toBeGreaterThanOrEqual(400); });
test('real worker holds A in two windows, repairs A after B, then rolls back waiting B', async ({ browser, browserName, request, baseURL }) => {
    test.skip(remote, 'Local release controls never apply to hosted mode');
    test.skip(browserName === 'webkit', 'Physical Safari worker lifecycle remains a device check');
    await request.post('/__fixture/select', { data: { build: 'a', publication: 'p-a' } });
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    try {
        const a = await context.newPage(), second = await context.newPage();
        await a.goto(baseURL!);
        await second.goto(baseURL!);
        await expect.poll(() => a.evaluate(() => navigator.serviceWorker.ready.then(() => true))).toBe(true);
        await a.reload();
        await second.reload();
        expect(await a.evaluate(() => (window as any).fixtureBuild)).toBe('a');
        await request.post('/__fixture/select', { data: { build: 'b', publication: 'p-b' } });
        await a.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
        await expect.poll(() => a.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
        await a.reload();
        expect(await a.evaluate(() => (window as any).fixtureBuild)).toBe('a');
        const repaired = await a.evaluate(async () => { for (const name of await caches.keys()) {
            const cache = await caches.open(name);
            for (const key of await cache.keys())
                if (key.url.endsWith('data.txt') || key.url.includes('data.txt?'))
                    await cache.delete(key);
        } return new Promise<any>(resolve => { const channel = new MessageChannel(); channel.port1.onmessage = e => { if (e.data.type === 'CACHE_STATUS')
            resolve(e.data); }; navigator.serviceWorker.controller!.postMessage({ type: 'CACHE_REPAIR', protocolVersion: 1, expectedBuildId: 'a'.repeat(64) }, [channel.port2]); }); });
        expect(repaired.state).toBe('ready');
        await request.post('/__fixture/select', { data: { build: 'a', publication: 'p-rollback' } });
        await a.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
        await expect.poll(() => a.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
        await a.close();
        await second.close();
        const reopened = await context.newPage();
        await reopened.goto(baseURL!);
        await expect.poll(() => reopened.evaluate(() => (window as any).fixtureBuild)).toBe('a');
        await context.setOffline(true);
        await reopened.reload();
        expect(await reopened.evaluate(() => (window as any).fixtureBuild)).toBe('a');
    }
    finally {
        await context.close();
        await request.post('/__fixture/select', { data: { build: 'actual', publication: 'p-actual' } });
    }
});
test('required runtime failure offers retry instead of accepting a partial deployment', async ({ page }) => {
    test.skip(remote, 'Fault injection belongs only to local fixtures');
    await page.route('**/sor.wasm', route => route.abort());
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.locator('#boot')).toBeVisible();
});
test('hosted-style release remains playable when storage and worklet audio are unavailable', async ({ page }) => {
    test.skip(remote, 'Local browser capability simulation');
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('Storage denied'); } }); Object.defineProperty(window, 'AudioWorkletNode', { value: undefined }); });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await enterSelection(page);
    await expect(page.locator('#boot')).toBeHidden({ timeout: 60000 });
    for (const name of ['Cow', 'Cow', 'Crow', 'Crow']) {
        await page.getByRole('button', { name, exact: true }).focus();
        await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('button', { name: 'Light', exact: true })).toBeEnabled({ timeout: 15000 });
});
test('active B rolls back to A at the natural boundary and retains local settings', async ({ browser, browserName, request, baseURL }) => {
    test.skip(remote || browserName === 'webkit', 'Local Chromium worker lifecycle; physical Safari remains required');
    await request.post('/__fixture/select', { data: { build: 'a', publication: 'p-a' } });
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    try {
        let page = await context.newPage();
        await page.goto(baseURL!);
        await page.evaluate(async () => { localStorage.setItem('deployment-setting', 'retained'); await navigator.serviceWorker.ready; });
        await page.reload();
        const switchTo = async (build: string, publication: string) => { await request.post('/__fixture/select', { data: { build, publication } }); const created = context.waitForEvent('serviceworker'); await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); }); const worker = await created; await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true); await page.close(); await expect.poll(() => worker.evaluate(() => !!(self as unknown as ServiceWorkerGlobalScope).registration.active && !(self as unknown as ServiceWorkerGlobalScope).registration.waiting)).toBe(true); page = await context.newPage(); await page.goto(baseURL!); await expect.poll(() => page.evaluate(() => (window as any).fixtureBuild)).toBe(build); };
        await switchTo('b', 'p-b');
        await switchTo('a', 'p-rollback-active');
        expect(await page.evaluate(() => localStorage.getItem('deployment-setting'))).toBe('retained');
        await context.setOffline(true);
        await page.reload();
        expect(await page.evaluate(() => (window as any).fixtureBuild)).toBe('a');
    }
    finally {
        await context.close();
        await request.post('/__fixture/select', { data: { build: 'actual', publication: 'p-actual' } });
    }
});
test('mixed edge shell and worker remain coherent and cannot claim mismatched readiness', async ({ browser, browserName, request, baseURL }) => {
    test.skip(remote || browserName === 'webkit', 'Local mixed-edge worker simulation');
    await request.post('/__fixture/select', { data: { build: 'b', workerBuild: 'a', publication: 'p-mixed-edge' } });
    const context = await browser.newContext({ serviceWorkers: 'allow' });
    try {
        const page = await context.newPage();
        await page.goto(baseURL!);
        expect(await page.evaluate(() => (window as any).fixtureBuild)).toBe('b');
        const result = await page.evaluate(async () => { const registration = await navigator.serviceWorker.ready; return new Promise<any>(resolve => { const channel = new MessageChannel(); channel.port1.onmessage = e => resolve(e.data); registration.active!.postMessage({ type: 'CACHE_STATUS', protocolVersion: 1, expectedBuildId: 'b'.repeat(64) }, [channel.port2]); }); });
        expect(result.state).toBe('error');
        expect(result.buildId).toBe('a'.repeat(64));
        expect(await page.evaluate(() => (window as any).fixtureBuild)).toBe('b');
    }
    finally {
        await context.close();
        await request.post('/__fixture/select', { data: { build: 'actual', publication: 'p-actual' } });
    }
});
