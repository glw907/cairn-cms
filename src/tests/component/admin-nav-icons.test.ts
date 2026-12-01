import { describe, it, expect } from 'vitest';
import { ADMIN_NAV_ICONS } from '../../lib/admin/admin-nav-icons.js';

describe('the bundled icon component map', () => {
  it('widens the allowlist to the full working set', () => {
    expect(Object.keys(ADMIN_NAV_ICONS).sort()).toEqual(
      [
        'anchor',
        'banknote',
        'bell',
        'calendar',
        'clipboard-list',
        'file-pen',
        'files',
        'graduation-cap',
        'image',
        'inbox',
        'key-round',
        'life-buoy',
        'list',
        'list-ordered',
        'mail',
        'megaphone',
        'menu',
        'package',
        'puzzle',
        'send',
        'settings',
        'shield-check',
        'table',
        'tags',
        'users',
        'users-round',
        'wrench',
      ].sort(),
    );
  });
});
