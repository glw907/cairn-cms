import { condition } from './conditions.js';

/** A failure that names a registered condition. */
export class CairnError extends Error {
  readonly conditionId: string;

  constructor(conditionId: string, options?: { message?: string }) {
    super(`${options?.message ?? condition(conditionId).title}. ${condition(conditionId).remediation}`);
    this.conditionId = conditionId;
  }
}
