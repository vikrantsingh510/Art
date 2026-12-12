import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('administrators page is admin-protected and uses grant APIs', () => {
  const page = read('app/admin/administrators/page.js');
  const manager = read('components/administrators-manager.js');
  const client = read('lib/api-client.js');
  const nav = read('lib/admin-nav.js');
  const layout = read('app/admin/layout.js');

  assert.match(page, /requireAdmin/);
  assert.match(page, /adminAdministrators/);
  assert.match(page, /AdministratorsManager/);
  assert.match(layout, /requireAdmin/);
  assert.match(nav, /href: '\/admin\/administrators'/);
  assert.match(nav, /label: 'Administrators'/);
  assert.match(client, /adminAdministrators: \(options\) => client\.get\('\/admin\/administrators'/);
  assert.match(client, /createAdminAdministrator: \(body, options\) => client\.post\('\/admin\/administrators'/);
  assert.match(client, /revokeAdminAdministrator: \(id, options\) => client\.delete\(`\/admin\/administrators\/\$\{id\}`/);
  assert.match(manager, /createAdminAdministrator/);
  assert.match(manager, /revokeAdminAdministrator/);
  assert.match(manager, /statusLabel|Pending/);
  assert.match(manager, /Active/);
  assert.match(manager, /window\.confirm/);
  assert.match(manager, /customer account will remain/i);
  assert.match(manager, /pendingButtonProps/);
  assert.match(manager, /EmptyState/);
  assert.match(manager, /Add Administrator/);
  assert.match(manager, /They will receive administrator access after signing in with this Google account/);
  assert.match(manager, /gmail\.com or googlemail\.com/);
  assert.match(manager, /clientGrantEmailError/);
  assert.doesNotMatch(manager, /invitation was sent|we emailed/i);
  assert.doesNotMatch(page, /service_role|SERVICE_ROLE|NEXT_PUBLIC_.*SERVICE/);
  assert.doesNotMatch(manager, /service_role|SERVICE_ROLE|NEXT_PUBLIC_.*SERVICE/);
  assert.doesNotMatch(client, /SERVICE_ROLE/);
});
