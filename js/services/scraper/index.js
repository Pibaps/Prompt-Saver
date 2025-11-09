// Entry point to expose a singleton PageScraper in both ESM and global scope
import { PageScraper } from './core.js';

const pageScraper = new PageScraper();

// Expose globally for legacy code that expects window.pageScraper
try { (globalThis || window).pageScraper = pageScraper; } catch (_) {}

export default pageScraper;
export { PageScraper };
