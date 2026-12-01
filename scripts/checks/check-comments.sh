#!/usr/bin/env bash
# check-comments.sh: the TypeScript comment gate. ESLint enforces TSDoc structure (eslint-plugin-tsdoc
# and eslint-plugin-jsdoc, including informative-docs for the paraphrase tell) and the em-dash ban on
# src/lib and the showcase's comments, and on the scripts eslint.config.js names. Code comments follow
# TSDoc; the em dash is out (keyboard/grep/monospace hygiene).
set -uo pipefail
cd "$(dirname "$0")/../.."

echo "== eslint (TSDoc structure + the em-dash ban on src/lib, the showcase, and the named scripts) =="
if node scripts/checks/lint.mjs; then
  echo "check-comments: OK"
else
  echo "check-comments: FAIL"
  exit 1
fi
