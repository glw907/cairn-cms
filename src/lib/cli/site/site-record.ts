// cairn-cms: how a site command reads the record of the site in the current folder. Every command
// that acts on a site's pages starts here, so a missing or invalid `cairn-site.json` stops each one
// the same way, before it reads or writes a page.
import { CairnError } from '../../diagnostics/error.js';
import { readSiteRecord, SITE_RECORD_FILE, type SiteRecord } from '../../site/record.js';

/**
 * Reads a site's record, or stops the command.
 * @param root - the site's root folder
 * @param command - the command's name, for the message
 * @returns the valid record
 * @throws CairnError `config.site-record-invalid` when the site has no record or it breaks its schema
 */
export function requireSiteRecord(root: string, command: string): SiteRecord {
  const read = readSiteRecord(root);
  if (read === undefined) {
    throw new CairnError('config.site-record-invalid', {
      message: `No ${SITE_RECORD_FILE} in ${root}. Run cairn ${command} in the site's root folder`,
    });
  }
  if ('problem' in read) throw new CairnError('config.site-record-invalid', { message: read.problem });
  return read.record;
}
