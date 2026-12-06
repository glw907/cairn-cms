// Unit tests for the spellcheck worker's merged-set logic, driving the handler factory with a fake
// engine and a capturing post. These tests exercise the pure merged-set layering (dialect engine,
// then personal/site, then session ignore), the protocol shapes, and the curly-apostrophe
// normalization applied at the handler boundary. The real wasm loads only for the dictionary chunk
// bound; the whole Worker path is proven by the spellcheck E2E.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi } from 'vitest';
import { SpellcheckerWasm } from 'spellchecker-wasm';
import {
  boundDictionaryChunks,
  createEngine,
  createWorkerMessageHandler,
  createSpellcheckHandler,
  type SpellEngine,
  type OutboundMessage,
} from '../../lib/admin/spellcheck-worker.js';

/** A fake engine: a fixed correct-word set, plus a fixed suggestion list for the suggest path. */
function fakeEngine(correctWords: ReadonlyArray<string>, suggestions: ReadonlyArray<string> = []): SpellEngine {
  const correct = new Set(correctWords.map((w) => w.toLowerCase()));
  return {
    check: (word) => correct.has(word.toLowerCase()),
    suggest: () => [...suggestions],
  };
}

/** Drives the handler and collects every posted message. */
function drive(engine: SpellEngine) {
  const posted: OutboundMessage[] = [];
  const handler = createSpellcheckHandler(engine);
  return {
    posted,
    send: (msg: Parameters<typeof handler.handle>[0]) => handler.handle(msg, (m) => posted.push(m)),
  };
}

describe('createSpellcheckHandler', () => {
  it('a check batch returns the right correct flags against the engine', () => {
    const { posted, send } = drive(fakeEngine(['hello']));
    send({
      type: 'check',
      seq: 1,
      words: [
        { id: 10, word: 'hello' },
        { id: 11, word: 'wrold' },
      ],
    });
    expect(posted).toEqual([
      {
        type: 'checked',
        seq: 1,
        results: [
          { id: 10, correct: true },
          { id: 11, correct: false },
        ],
      },
    ]);
  });

  it('a suggest returns the engine ranked list', () => {
    const { posted, send } = drive(fakeEngine([], ['world', 'word']));
    send({ type: 'suggest', seq: 2, word: 'wrold' });
    expect(posted).toEqual([{ type: 'suggested', seq: 2, word: 'wrold', suggestions: ['world', 'word'] }]);
  });

  it('addWord makes a previously-incorrect word correct on the next check', () => {
    const { posted, send } = drive(fakeEngine(['hello']));
    send({ type: 'check', seq: 1, words: [{ id: 1, word: 'cairn' }] });
    expect(posted[0]).toEqual({ type: 'checked', seq: 1, results: [{ id: 1, correct: false }] });

    send({ type: 'addWord', word: 'cairn' });
    send({ type: 'check', seq: 2, words: [{ id: 1, word: 'cairn' }] });
    expect(posted[1]).toEqual({ type: 'checked', seq: 2, results: [{ id: 1, correct: true }] });
  });

  it('addWord accepts a batch of words', () => {
    const { posted, send } = drive(fakeEngine([]));
    send({ type: 'addWord', words: ['foo', 'bar'] });
    send({
      type: 'check',
      seq: 1,
      words: [
        { id: 1, word: 'foo' },
        { id: 2, word: 'bar' },
      ],
    });
    expect(posted[0]).toEqual({
      type: 'checked',
      seq: 1,
      results: [
        { id: 1, correct: true },
        { id: 2, correct: true },
      ],
    });
  });

  it('ignoreWord makes a previously-incorrect word correct for the session', () => {
    const { posted, send } = drive(fakeEngine(['hello']));
    send({ type: 'check', seq: 1, words: [{ id: 1, word: 'teh' }] });
    expect(posted[0]).toEqual({ type: 'checked', seq: 1, results: [{ id: 1, correct: false }] });

    send({ type: 'ignoreWord', word: 'teh' });
    send({ type: 'check', seq: 2, words: [{ id: 1, word: 'teh' }] });
    expect(posted[1]).toEqual({ type: 'checked', seq: 2, results: [{ id: 1, correct: true }] });
  });

  it('respects the merged-set ordering: dialect engine, then personal/site, then ignore', () => {
    // The engine knows only "colour" (the dialect layer). "brandname" is correct via the personal
    // layer, "typo" via the session ignore layer. A word in no layer stays incorrect.
    const { posted, send } = drive(fakeEngine(['colour']));
    send({ type: 'addWord', word: 'brandname' });
    send({ type: 'ignoreWord', word: 'typo' });
    send({
      type: 'check',
      seq: 1,
      words: [
        { id: 1, word: 'colour' },
        { id: 2, word: 'brandname' },
        { id: 3, word: 'typo' },
        { id: 4, word: 'unknown' },
      ],
    });
    expect(posted[0]).toEqual({
      type: 'checked',
      seq: 1,
      results: [
        { id: 1, correct: true },
        { id: 2, correct: true },
        { id: 3, correct: true },
        { id: 4, correct: false },
      ],
    });
  });

  it('matches the personal and ignore sets case-insensitively, like the engine', () => {
    const { posted, send } = drive(fakeEngine([]));
    send({ type: 'addWord', word: 'Cairn' });
    send({ type: 'ignoreWord', word: 'Teh' });
    send({
      type: 'check',
      seq: 1,
      words: [
        { id: 1, word: 'cairn' },
        { id: 2, word: 'TEH' },
      ],
    });
    expect(posted[0]).toEqual({
      type: 'checked',
      seq: 1,
      results: [
        { id: 1, correct: true },
        { id: 2, correct: true },
      ],
    });
  });

  it('answers correct for a curly-quote word when the engine only knows the straight form', () => {
    // Paste-from-web prose produces U+2019 ("smart quote") apostrophes, but the dictionary asset
    // holds straight-quote contractions only.
    const { posted, send } = drive(fakeEngine(["we'll"]));
    send({ type: 'check', seq: 1, words: [{ id: 1, word: 'we’ll' }] });
    expect(posted[0]).toEqual({ type: 'checked', seq: 1, results: [{ id: 1, correct: true }] });
  });

  it('addWord with a curly form answers a later straight-form check, and the reverse', () => {
    const { posted, send } = drive(fakeEngine([]));
    send({ type: 'addWord', word: 'don’t' });
    send({ type: 'check', seq: 1, words: [{ id: 1, word: "don't" }] });
    expect(posted[0]).toEqual({ type: 'checked', seq: 1, results: [{ id: 1, correct: true }] });

    send({ type: 'addWord', word: "can't" });
    send({ type: 'check', seq: 2, words: [{ id: 1, word: 'can’t' }] });
    expect(posted[1]).toEqual({ type: 'checked', seq: 2, results: [{ id: 1, correct: true }] });
  });

  it('suggest normalizes a curly-quote word to the straight form before the engine lookup', () => {
    const { posted, send } = drive(fakeEngine([], ['do not']));
    send({ type: 'suggest', seq: 1, word: 'don’t' });
    expect(posted[0]).toEqual({
      type: 'suggested',
      seq: 1,
      word: 'don’t',
      suggestions: ['do not'],
    });
  });
});

describe('boundDictionaryChunks', () => {
  const asset = (name: string): Uint8Array<ArrayBuffer> =>
    new Uint8Array(readFileSync(fileURLToPath(new URL(`../../lib/admin/spellcheck-assets/${name}`, import.meta.url))));

  /** A stream that delivers the bytes in reads of the given sizes, then the rest in one read. */
  function reads(bytes: Uint8Array, sizes: ReadonlyArray<number>): ReadableStream<Uint8Array> {
    let at = 0;
    return new ReadableStream({
      start(controller) {
        for (const size of sizes) {
          controller.enqueue(bytes.slice(at, at + size));
          at += size;
        }
        controller.enqueue(bytes.slice(at));
        controller.close();
      },
    });
  }

  it('loads the real engine from the browser read sequence that once trapped it unbounded', async () => {
    // A sequence captured from Chromium: 41127 bytes, then a read past the library's old 1MiB cap.
    // spellchecker-wasm 0.3.3 trapped with `unreachable` on it; 0.4.0 no longer does, so this pins
    // that the bounded stream loads and `boundDictionaryChunks` stays a harmless guard until its
    // retirement is confirmed in a real browser (BACKLOG).
    const sequence = [41127, 1068251];
    const dictionary = asset('dictionary-en-us.txt');
    const wasm = (): Response =>
      new Response(asset('spellchecker-wasm.wasm'), { headers: { 'content-type': 'application/wasm' } });

    const bounded = new Response(boundDictionaryChunks(reads(dictionary, sequence)));
    await expect(new SpellcheckerWasm(() => {}).prepareSpellchecker(wasm(), bounded)).resolves.toBeUndefined();
  });
});

describe('dictionary-en-us.txt contraction coverage', () => {
  const dictionaryPath = fileURLToPath(
    new URL('../../lib/admin/spellcheck-assets/dictionary-en-us.txt', import.meta.url),
  );
  const lines = readFileSync(dictionaryPath, 'utf-8').split('\n').filter((line) => line.length > 0);

  // A dictionary entry is "word count"; keep only the word for whole-word, case-insensitive lookups.
  const words = lines.map((line) => line.split(' ')[0]!.toLowerCase());

  const appended = [
    "you've",
    "you'll",
    "you're",
    "you'd",
    "i've",
    "i'd",
    "we've",
    "we're",
    "we'd",
    "they're",
    "they've",
    "they'd",
    "he'd",
    "she'd",
    "isn't",
    "aren't",
    "weren't",
    "doesn't",
    "didn't",
    "hasn't",
    "haven't",
    "hadn't",
    "that'll",
    "there'll",
    "what'll",
    "who'll",
    "y'all",
    "ma'am",
    "o'clock",
  ];

  it.each(["you've", "doesn't", "they're", "isn't", "we're"])(
    '%s is present as a whole-word entry',
    (word) => {
      expect(words).toContain(word);
    },
  );

  it('no entry in the appended contraction set is duplicated case-insensitively', () => {
    for (const word of appended) {
      const occurrences = words.filter((candidate) => candidate === word).length;
      expect(occurrences).toBe(1);
    }
  });
});

describe('createWorkerMessageHandler', () => {
  const init = { type: 'init', wasmUrl: '/w.wasm', dictionaryUrl: '/d.txt' } as const;

  it('replays an addWord sent before the engine resolves, so the first check answers correct', async () => {
    const posted: OutboundMessage[] = [];
    let resolveEngine!: (engine: SpellEngine) => void;
    const receive = createWorkerMessageHandler(
      () => new Promise<SpellEngine>((resolve) => (resolveEngine = resolve)),
      (m) => posted.push(m),
    );
    receive(init);
    receive({ type: 'addWord', words: ['Cairnish'] });
    receive({ type: 'ignoreWord', word: 'Zorp' });
    receive({ type: 'check', seq: 0, words: [{ id: 1, word: 'x' }] });
    expect(posted).toEqual([{ type: 'error', detail: 'spellchecker not ready' }]);
    posted.length = 0;
    resolveEngine(fakeEngine([]));
    await vi.waitFor(() => expect(posted).toEqual([{ type: 'ready' }]));
    receive({
      type: 'check',
      seq: 1,
      words: [
        { id: 1, word: 'cairnish' },
        { id: 2, word: 'zorp' },
        { id: 3, word: 'nope' },
      ],
    });
    expect(posted[1]).toEqual({
      type: 'checked',
      seq: 1,
      results: [
        { id: 1, correct: true },
        { id: 2, correct: true },
        { id: 3, correct: false },
      ],
    });
  });

  it('calls load in the same turn the init message arrives', () => {
    const load = vi.fn(() => new Promise<SpellEngine>(() => {}));
    const receive = createWorkerMessageHandler(load, () => {});
    receive(init);
    expect(load).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledWith(init);
  });

  it('replays held words in the order they arrived', async () => {
    const posted: OutboundMessage[] = [];
    const touched: string[] = [];
    // A getter records the turn each held message is read, which is the replay order.
    const held = (name: string) => ({
      type: 'addWord' as const,
      get word() {
        touched.push(name);
        return name;
      },
    });
    let resolveEngine!: (engine: SpellEngine) => void;
    const receive = createWorkerMessageHandler(
      () => new Promise<SpellEngine>((resolve) => (resolveEngine = resolve)),
      (m) => posted.push(m),
    );
    receive(init);
    receive(held('first'));
    receive(held('second'));
    receive(held('third'));
    expect(touched).toEqual([]);
    resolveEngine(fakeEngine([]));
    await vi.waitFor(() => expect(posted).toEqual([{ type: 'ready' }]));
    expect([...new Set(touched)]).toEqual(['first', 'second', 'third']);
  });

  it('reports a throw during the replay of held words through fail', async () => {
    const posted: OutboundMessage[] = [];
    let resolveEngine!: (engine: SpellEngine) => void;
    const receive = createWorkerMessageHandler(
      () => new Promise<SpellEngine>((resolve) => (resolveEngine = resolve)),
      (m) => posted.push(m),
    );
    receive(init);
    receive({ type: 'addWord', words: [42 as unknown as string] });
    resolveEngine(fakeEngine([]));
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({ type: 'error' });
    expect(posted.some((m) => m.type === 'ready')).toBe(false);
  });

  it('posts error, never ready, when the dictionary fetch is a 404', async () => {
    const wasm = new Response('wasm', { status: 200 });
    const missing = new Response('<html>', { status: 404 });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === init.wasmUrl ? wasm : missing)));
    const posted: OutboundMessage[] = [];
    const receive = createWorkerMessageHandler(createEngine, (m) => posted.push(m));
    receive(init);
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    vi.unstubAllGlobals();
    expect(posted[0]).toMatchObject({ type: 'error' });
    expect(posted.some((m) => m.type === 'ready')).toBe(false);
  });
});
