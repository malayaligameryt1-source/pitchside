/** Everything every page does before its own work. */

import { mountNav, initTheme, mountChrome, mountFavButtons, mountReveal, loadStatus } from './common.js';
import { mountRail, mountCountdowns } from './live.js';

export async function boot() {
  mountNav();
  initTheme();
  mountChrome();
  mountFavButtons();
  mountReveal();

  const status = await loadStatus();

  const mount = document.querySelector('[data-rail]');
  const meta = document.querySelector('[data-rail-meta]');
  const rail = mount ? await mountRail({ mount, meta, status }) : null;

  mountCountdowns();
  return { status, rail };
}
