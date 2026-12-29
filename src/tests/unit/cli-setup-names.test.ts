// cairn-cms: the names setup derives from a site's name.
import { describe, expect, it } from 'vitest';
import { deriveNames } from '../../lib/cli/setup/names.js';

describe('deriveNames', () => {
  it('derives the slug and every name from the site name', () => {
    expect(deriveNames("  Ada's  Harbor & Hill #1! ")).toEqual({
      slug: 'ada-s-harbor-hill-1',
      repository: 'ada-s-harbor-hill-1',
      worker: 'ada-s-harbor-hill-1',
      database: 'ada-s-harbor-hill-1-auth',
      bucket: 'ada-s-harbor-hill-1-media',
      app: 'cairn-ada-s-harbor-hill-1',
      deployToken: 'cairn-deploy-ada-s-harbor-hill-1',
    });
    expect(deriveNames('Café Ålesund').slug).toBe('caf-lesund');

    const refusal = { conditionId: 'setup.inputs-invalid', message: expect.stringContaining('siteName') };
    expect(() => deriveNames('港')).toThrow(expect.objectContaining(refusal));
  });

  it('a site named cairn-x gets the app cairn-x, not cairn-cairn-x', () => {
    expect(deriveNames('Cairn X').app).toBe('cairn-x');
    expect(deriveNames('cairn-x').app).toBe('cairn-x');
    expect(deriveNames('Cairns of Skye').app).toBe('cairn-cairns-of-skye');
  });

  it('cuts the app name to 34 characters and the slug to 40', () => {
    const long = deriveNames('a'.repeat(60));
    expect(long.slug).toBe('a'.repeat(40));
    expect(long.app).toBe(`cairn-${'a'.repeat(28)}`);

    // A cut that lands on a hyphen drops it.
    const hyphens = deriveNames(`${'b'.repeat(27)} ${'c'.repeat(11)} d`);
    expect(hyphens.slug).toBe(`${'b'.repeat(27)}-${'c'.repeat(11)}`);
    expect(hyphens.app).toBe(`cairn-${'b'.repeat(27)}`);
  });
});
