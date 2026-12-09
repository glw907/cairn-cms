// The delete refusal's words, which the list and the edit screen both render and announce.
import { describe, expect, it } from 'vitest';
import { deleteRefusalText } from '../../lib/admin/refusal.js';

describe('deleteRefusalText', () => {
  it('says 1 entry now links to it for one inbound link', () => {
    const words = deleteRefusalText('post', 1, 'link');
    expect(words.title).toBe('This post could not be deleted.');
    expect(words.detail).toBe('1 entry now links to it. Remove or repoint the link listed below, then delete again.');
  });

  it('says 2 entries now link to it for two', () => {
    expect(deleteRefusalText('post', 2, 'link').detail).toBe(
      '2 entries now link to it. Remove or repoint the links listed below, then delete again.',
    );
  });

  it('says 1 entry includes it for one including entry', () => {
    expect(deleteRefusalText('fragment', 1, 'include').detail).toBe(
      '1 entry includes it. Remove the include first, then delete again.',
    );
  });

  it('says 2 entries include it for two', () => {
    expect(deleteRefusalText('fragment', 2, 'include').detail).toBe(
      '2 entries include it. Remove the include first, then delete again.',
    );
  });

  it('keeps an acronym such as FAQ in capitals in the refusal', () => {
    const words = deleteRefusalText('FAQ', 1, 'link');
    expect(words.title).toBe('This FAQ could not be deleted.');
    expect(deleteRefusalText('Press release', 1, 'link').title).toBe('This press release could not be deleted.');
  });

  it('names the noun in lower case', () => {
    const words = deleteRefusalText('Post', 1, 'link');
    expect(words.title).toBe('This post could not be deleted.');
    expect(words.announcement).toBe(`${words.title} ${words.detail}`);
  });
});
