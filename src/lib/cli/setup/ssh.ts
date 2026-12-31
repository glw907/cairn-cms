// cairn-cms: the refusal of a run over SSH. It stands alone so that `cairn new` can refuse before it loads setup.
import { CairnError } from '../../diagnostics/error.js';

/**
 * Refuses a run whose approvals would open on another computer than the owner's.
 * @throws CairnError `setup.over-ssh` in an SSH session
 */
export function refuseOverSsh(env: Readonly<Record<string, string | undefined>>): void {
  if (!env.SSH_CONNECTION && !env.SSH_TTY) return;
  const message = "Setup can't run over SSH. GitHub sends each approval back to a browser on the computer that runs setup";
  throw new CairnError('setup.over-ssh', { message });
}
