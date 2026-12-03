import { expect, test } from 'vitest';
import * as dev from './index.js';

// A site reaches the dev backend through `devBackendHandle`, reads the recorded commits through the
// two readers, and injects the tidy double. The fake stores stay behind the handle.
test('the dev package root exports the handle, the commit readers, and the tidy double', () => {
  expect(dev.devBackendHandle).toBeTypeOf('function');
  expect(dev.lastRecordedCommit).toBeTypeOf('function');
  expect(dev.committedFile).toBeTypeOf('function');
  expect(dev.createFakeAnthropic).toBeTypeOf('function');
});

test('the dev package root names no fake store', () => {
  for (const name of ['createDevBackend', 'createFakeAuthDb', 'createFakeAppDb', 'createFakeR2']) {
    expect(name in dev).toBe(false);
  }
});
