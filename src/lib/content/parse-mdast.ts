// cairn-cms: the one Markdown-to-mdast parser. The render pipeline, the pasted-HTML converter, and
// the directive stringifier build their own processors, because each does more than parse.
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkDirective from 'remark-directive';
import type { Root } from 'mdast';

/** The syntax a parse reads beyond CommonMark. Each option is off unless set. */
interface ParseMdastOptions {
  /** GitHub Flavored Markdown: tables, task lists, strikethrough, footnotes, and bare-URL links. */
  gfm?: boolean;
  /** The `:::name`, `::name`, and `:name` directive forms. Off, they parse as literal text. */
  directives?: boolean;
}

/** Parse Markdown into an mdast tree, with no transforms run over it. */
export function parseMdast(markdown: string, options: ParseMdastOptions = {}): Root {
  const processor = unified().use(remarkParse);
  if (options.gfm) processor.use(remarkGfm);
  if (options.directives) processor.use(remarkDirective);
  return processor.parse(markdown);
}
