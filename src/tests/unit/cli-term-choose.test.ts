import { describe, expect, it } from 'vitest';
import { showChoose, type ChooseOptions } from '../../lib/cli/term/index.js';
import { DOWN, drive, ENTER, ESCAPE, expectGivenBack, fakeTerminal, open, readPlainLines, TRUE_COLOR } from './_fake-terminal.js';

const STUDIO = { id: '1', name: 'Example Studio' };
const CLUB = { id: '2', name: 'Rowing Club' };
const DOMAINS: Record<string, string[]> = { 1: ['example.com', 'example.net'], 2: ['club.example'] };
/** Backspaces enough to empty a field. */
const CLEAR = '\x7f'.repeat(40);

/** Shows the questions on a fake terminal, which holds the first one. An address in `used` has a DNS record. */
async function start({ used = [], ...options }: Partial<ChooseOptions> & { used?: string[] } = {}) {
  const fake = fakeTerminal({ env: TRUE_COLOR });
  const checked: string[] = [];
  const result = showChoose(await open(fake), {
    accounts: [STUDIO],
    listDomains: async ({ id }) => DOMAINS[id],
    async checkAddress({ address }) {
      checked.push(address);
      return used.includes(address) ? 'in-use' : 'free';
    },
    ...options,
  });
  const run = drive(fake, result);
  await run.send('');
  /** The screen on one line, so that a wrapped sentence reads whole. */
  const read = () => readPlainLines(fake).join(' ').replaceAll(/[\s▌]+/g, ' ');
  return {
    fake,
    result,
    checked,
    ...run,
    read,
    /** The question's label, which is the only bold line under the title. */
    readAsked: () => readPlainLines(fake).filter((_, index) => fake.lastLines()[index].includes('\x1b[1m'))[1]?.trim(),
  };
}

describe('the account and the domain', () => {
  it('asks which account only when there are several', async () => {
    const one = await start();
    expect(one.readAsked()).toBe('Domain');
    expect(one.read()).toContain('Account Example Studio');
    await one.stop();

    const several = await start({ accounts: [STUDIO, CLUB] });
    expect(several.readAsked()).toBe('Account');
    expect(several.read()).toContain('CHOOSE A CLOUDFLARE ACCOUNT');
    await several.send(DOWN, ENTER);
    // The domains are those of the account just chosen.
    expect(several.read()).toContain('CHOOSE A DOMAIN');
    expect(several.readMarked()).toEqual(['club.example']);
    await several.stop();
  });

  it('the domain list starts on its first row', async () => {
    const run = await start();
    expect(run.readMarked()).toEqual(['example.com']);
    await run.stop();
  });

  it('an account with no domain ends the questions without one', async () => {
    const run = await start({ listDomains: async () => [] });
    expect(await run.result).toEqual({ kind: 'finished', answer: { account: STUDIO } });
    expectGivenBack(run.fake);
  });

  it('only Ctrl+C works while a lookup runs, and it ends the lookup', async () => {
    let signal: AbortSignal | undefined;
    const run = await start({
      listDomains: (_, given) => {
        signal = given;
        return new Promise(() => {});
      },
    });
    const waiting = run.read();
    expect(waiting).toContain('Finding the domains in this account. Ctrl+C stop');
    await run.send(ENTER, ESCAPE);
    expect(run.read()).toContain('Finding the domains');
    await run.stop();
    expect(signal?.aborted).toBe(true);
    expect(run.read()).not.toContain('Ctrl+C');
  });

  it('a lookup that fails rejects and restores the terminal', async () => {
    const run = await start({ checkAddress: () => Promise.reject(new Error('no network')) });
    run.fake.input.write(ENTER);
    run.fake.input.write(ENTER);
    await expect(run.result).rejects.toThrow('no network');
    expectGivenBack(run.fake);
  });
});

describe('the address', () => {
  it('takes the domain itself as the default address', async () => {
    const run = await start();
    await run.send(DOWN, ENTER);
    expect(run.readMarked()).toEqual(['example.net']);
    await run.send(ENTER);
    expect(await run.result).toEqual({ kind: 'finished', answer: { account: STUDIO, domain: 'example.net', address: 'example.net' } });
    expect(run.checked).toEqual(['example.net']);
    expectGivenBack(run.fake);
  });

  it('an address in use shows the reason and asks again', async () => {
    const run = await start({ used: ['www.example.com'] });
    await run.send(ENTER, CLEAR, 'www.example.com', ENTER);
    expect(run.read()).toContain('www.example.com already has a DNS record.');
    expect(run.readAsked()).toBe('Address');
    expect(run.readMarked()).toEqual(['www.example.com']);
    await run.send(CLEAR, 'notes.example.com', ENTER);
    expect(await run.result).toMatchObject({ answer: { address: 'notes.example.com' } });
    expect(run.checked).toEqual(['www.example.com', 'notes.example.com']);
  });

  it('refuses an address outside the domain without looking it up', async () => {
    const run = await start();
    await run.send(ENTER);
    for (const address of ['', 'example.net', 'notexample.com', '.example.com', 'a b.example.com', '-a.example.com', 'https://example.com']) {
      await run.send(CLEAR, address, ENTER);
      expect(run.read(), address).toContain('Enter example.com or a name under it');
    }
    expect(run.checked).toEqual([]);
    await run.send(CLEAR, ' News.Example.com ', ENTER);
    expect(await run.result).toMatchObject({ answer: { address: 'news.example.com' } });
  });
});

describe('the way back', () => {
  it('Escape on the address goes back to the domain and keeps it', async () => {
    const run = await start();
    await run.send(DOWN, ENTER);
    expect(run.readAsked()).toBe('Address');
    await run.send(ESCAPE);
    expect(run.readAsked()).toBe('Domain');
    expect(run.readMarked()).toEqual(['example.net']);
    await run.stop();
  });

  it('Escape on the first choice after sign-in does nothing', async () => {
    const run = await start({ accounts: [STUDIO, CLUB] });
    const before = run.read();
    expect(before).not.toContain('Esc');
    await run.send(ESCAPE);
    expect(run.read()).toBe(before);
    await run.stop();
  });

  it('an account that was not asked is skipped on the way back', async () => {
    const run = await start();
    await run.send(ENTER);
    expect(run.read()).toContain('Esc back');
    await run.send(ESCAPE, ESCAPE);
    expect(run.readAsked()).toBe('Domain');
    expect(run.read()).not.toContain('Esc');
    await run.stop();
  });

  it('another account drops the domain and lists its own', async () => {
    const run = await start({ accounts: [STUDIO, CLUB] });
    await run.send(ENTER, DOWN, ENTER, ESCAPE, ESCAPE);
    expect(run.readMarked()).toEqual(['Example Studio']);
    // The same account again keeps the domain.
    await run.send(ENTER);
    expect(run.readMarked()).toEqual(['example.net']);
    await run.send(ESCAPE, DOWN, ENTER, ENTER, ENTER);
    expect(await run.result).toMatchObject({ answer: { account: CLUB, domain: 'club.example', address: 'club.example' } });
  });
});
