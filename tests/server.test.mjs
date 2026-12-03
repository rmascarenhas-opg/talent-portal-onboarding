import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createPreviewServer} from '../server.mjs';

test('standalone server serves the final page and local assets without exposing repository files', async t => {
  const server = createPreviewServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Your onboarding|onboarding/);
  for (const [url, type] of [
    ['/app.js', 'text/javascript'], ['/design-system.css', 'text/css'],
    ['/assets/icons.svg', 'image/svg+xml'], ['/assets/fonts/EuclidCircularA-Regular.woff2', 'font/woff2'],
    ['/assets/opg-blog.jpg', 'image/jpeg']
  ]) {
    const response = await fetch(base + url, {method: 'HEAD'});
    assert.equal(response.status, 200, url);
    assert.ok(response.headers.get('content-type').startsWith(type), url);
    assert.ok(Number(response.headers.get('content-length')) > 0, url);
  }
  assert.equal((await fetch(base + '/package.json')).status, 404);
  assert.equal((await fetch(base + '/%2e%2e%2fpackage.json')).status, 403);
  assert.equal((await fetch(base + '/%zz')).status, 400);
  assert.equal((await fetch(base, {method: 'POST'})).status, 405);
});
