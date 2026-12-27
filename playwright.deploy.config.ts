import { defineConfig, devices } from '@playwright/test';
const remote = process.env.SOR_DEPLOY_URL;
if (remote) {
    const u = new URL(remote);
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/')
        throw new Error('SOR_DEPLOY_URL must be a root HTTPS origin');
}
export default defineConfig({ testDir: './tests/e2e', testMatch: 'deployment.spec.ts', outputDir: 'test-results/deployment', workers: 1, timeout: 120000, projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], serviceWorkers: 'allow' } }, { name: 'webkit', use: { ...devices['Desktop Safari'], serviceWorkers: 'allow' } }], use: { baseURL: remote ?? 'http://127.0.0.1:4183' }, webServer: remote ? undefined : { command: 'bun tests/e2e/fixtures/deployment-server.ts', url: 'http://127.0.0.1:4183', timeout: 120000, reuseExistingServer: false } });
