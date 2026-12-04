// CairnError: a thrown failure that names a known condition. A catch site narrows on it, logs from
// the condition, and renders the condition's message in place of an opaque string.
import { condition, type CairnCondition } from './conditions.js';

export class CairnError extends Error {
  readonly conditionId: string;
  readonly condition: CairnCondition;
  /**
   * The message the throw was given, or the condition's title when it was given none, without the
   * remedy. A screen that shows the failure to an editor reads this in place of `message`.
   */
  readonly detail: string;

  constructor(conditionId: string, options?: { cause?: unknown; message?: string }) {
    const resolved = condition(conditionId);
    const detail = options?.message ?? resolved.title;
    // The registry remediation follows the detail, so the thrown text names the next step. A
    // message of several lines ends in a list, so the remedy takes a line of its own after it.
    super(
      detail.includes('\n')
        ? `${detail.replace(/\n+$/, '')}\n${resolved.remediation}`
        : `${detail.replace(/\.$/, '')}. ${resolved.remediation}`,
      options?.cause !== undefined ? { cause: options.cause } : undefined
    );
    this.name = 'CairnError';
    this.conditionId = conditionId;
    this.condition = resolved;
    this.detail = detail;
  }
}
