// The one pageshow listener the admin screens share.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetOnPageShow, whenRestored } from '../../lib/admin/page-restore.js';

function show(target: EventTarget, persisted: boolean) {
  const event = new Event('pageshow');
  Object.defineProperty(event, 'persisted', { value: persisted });
  target.dispatchEvent(event);
}

describe('resetOnPageShow', () => {
  let fakeWindow: EventTarget;

  beforeEach(() => {
    fakeWindow = new EventTarget();
    vi.stubGlobal('window', fakeWindow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('runs a reset only when its condition holds', () => {
    const reset = vi.fn();
    resetOnPageShow(reset, whenRestored);
    show(fakeWindow, false);
    expect(reset).not.toHaveBeenCalled();
    show(fakeWindow, true);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('runs on every show when no condition is given', () => {
    const reset = vi.fn();
    resetOnPageShow(reset);
    show(fakeWindow, false);
    show(fakeWindow, true);
    expect(reset).toHaveBeenCalledTimes(2);
  });

  it('stops listening once the returned function runs', () => {
    const reset = vi.fn();
    const stop = resetOnPageShow(reset);
    stop();
    show(fakeWindow, true);
    expect(reset).not.toHaveBeenCalled();
  });
});
