// cairn-audit's barrel: the runner, the report, and the config behind one import path for the
// bin and the scripts that load dist/audit/index.js. The audit is internal (no public package
// subpath), so this carries only the names those readers take; it carries no logic.
export { runStatic, selectRules } from './run.js';
export { formatReport, exitCodeFor } from './report.js';
export { DEFAULT_PALETTE_CSS_FILES, loadConfig, parseArgs, resolveConfig, USAGE } from './config.js';
export { parseSheet } from './sheet.js';
export { staticRules } from './rules/static/index.js';
export { loadImportChain, nodeChainFs } from './import-chain.js';
export { loadDaisyThemeKeys, loadTailwindVariables, nodePeers } from './peers.js';
export { measureThemeContrast } from './rules/static/theme-contrast.js';
