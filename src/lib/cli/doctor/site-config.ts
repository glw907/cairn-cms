// cairn-cms: the doctor check on the site's YAML config. It runs the engine's own `parseSiteConfig`
// over the one path the engine reads, so a config the build and the admin would refuse fails here
// with the same message.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CairnError } from '../../diagnostics/error.js';
import { parseSiteConfig } from '../../nav/site-config.js';
import type { CheckResult, DoctorCheck } from './check.js';

/** The one path the engine reads the site config from, relative to the site's folder. */
const DEFAULT_SITE_CONFIG_PATH = 'src/site/site.config.yaml';

/** Fails when `src/site/site.config.yaml` doesn't parse, lacks a `siteName`, or holds a key the engine doesn't read. */
export const siteConfig: DoctorCheck = {
  id: 'config.site-config',
  condition: 'config.site-config-invalid',
  passTitle: 'Site config validates',
  skipTitle: 'Site config',
  needsSite: false,
  async run({ dir }): Promise<CheckResult> {
    const path = join(dir, DEFAULT_SITE_CONFIG_PATH);
    if (!existsSync(path)) {
      return { state: 'unknown', detail: `found no ${DEFAULT_SITE_CONFIG_PATH}, so cairn couldn't read the site config` };
    }
    try {
      parseSiteConfig(readFileSync(path, 'utf8'));
    } catch (error) {
      // A CairnError's `detail` leaves off the remedy, which the report prints as its own line.
      const message = error instanceof CairnError ? error.detail : error instanceof Error ? error.message : String(error);
      return { state: 'fail', detail: `${DEFAULT_SITE_CONFIG_PATH}: ${message}` };
    }
    return { state: 'pass', detail: `${DEFAULT_SITE_CONFIG_PATH} parses` };
  },
};
