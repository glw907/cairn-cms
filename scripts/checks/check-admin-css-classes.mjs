// cairn-cms: the admin-CSS class-compilation gate, graduated into the packaged cairn-audit
// engine's no-uncompiled-class rule (src/lib/audit/rules/static/no-uncompiled-class.ts): every
// class token an admin component's markup references has to compile into the built
// cairn-admin.css, or be a name the component's scoped <style> block defines locally. The
// regex substrate this gate used to carry (a hand-rolled brace-matched class-attribute scanner)
// is gone; svelte/compiler and the built-sheet resolver are the substrate now, exercised by the
// audit's fixture suite (src/tests/unit/audit/rules/no-uncompiled-class.test.ts).
//
// The allowlist this gate used to read from scripts/admin-css-classes-allowlist.json is gone
// too: the graduation's no-drift proof found all twelve of its entries already dead (the
// CairnMediaLibrary/ComponentInsertDialog/IconPicker/MediaPicker/EditPage/EditorToolbar
// test-selector and glyph-sharing hooks each now carry their local <style> block marker
// declaring the class, a genuine fix rather than a suppression), so both the old regex substrate
// and this one already find zero uncompiled classes with no allowlist at all. See the graduation
// commit for the no-drift proof.
//
// This gate runs against the engine's tree with no cairn-audit.config.json, so the shared
// loadConfig/runStatic pipeline resolves `sheet` to its packaged-sheet-only default: the ENGINE's
// own markup has no site-authored compiled-class source to name, the case the list-valued `sheet`
// config exists for. A consumer wiring this same rule into their build gets the list for free
// through the shared config contract.
//
// The run hands `runStatic` every rule except the public-scope ones, so the public scope and its
// empty-scope error stay out of an engine-tree run that names no public roots.
//
// Wired as `npm run check:admin-css-classes`.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scopeReport } from './audit-gate.mjs';
import { ROOT, runCheck } from './shared.mjs';

const RULE_IDS = ['no-uncompiled-class'];

async function main() {
  try {
    const { loadConfig } = await import('../../dist/audit/config.js');
    const { exitCodeFor, formatReport } = await import('../../dist/audit/report.js');
    const { staticRules } = await import('../../dist/audit/rules/static/index.js');
    const { runStatic } = await import('../../dist/audit/run.js');
    const rules = staticRules().filter((rule) => !rule.publicScope);
    const report = scopeReport(runStatic(loadConfig(ROOT), rules), RULE_IDS);
    if (exitCodeFor(report) !== 0) return [formatReport(report)];
    console.log(formatReport(report));
    return [];
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-admin-css-classes', main);
}
