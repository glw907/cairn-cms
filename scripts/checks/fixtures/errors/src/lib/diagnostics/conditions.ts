/** The conditions a typed error may name. */
const REGISTRY: Record<string, { title: string; remediation: string }> = {
  'demo.broken': { title: 'The demo is broken', remediation: 'Fix the demo.' },
};

/** The registered condition for an id. */
export function condition(id: string): { title: string; remediation: string } {
  const found = REGISTRY[id];
  if (!found) throw new Error(`cairn: unknown condition: ${id}`);
  return found;
}
