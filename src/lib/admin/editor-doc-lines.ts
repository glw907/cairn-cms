// cairn-cms: the one full-document line-array read the editor's decoration and fold passes share.
// editor-highlight and editor-modes rebuild it per doc change (a caret move or scroll reuses the
// cached array; only a doc change refetches it), and the include, media, and fold scans read it
// once per rebuild. Each pass needs the whole document's lines up front, since a container's or a
// paragraph's boundaries can open above the visible range. The EditorState reference below is
// type-only, so this module carries no runtime CodeMirror dependency and stays safe for every
// dynamically-loaded caller.
import type { EditorState } from '@codemirror/state';

/** Every line's text in `state`'s document, indexed 0 to `doc.lines - 1`. */
export function docLines(state: EditorState): string[] {
  const doc = state.doc;
  const lines: string[] = [];
  for (let n = 1; n <= doc.lines; n++) lines.push(doc.line(n).text);
  return lines;
}
