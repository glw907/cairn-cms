// A preview link is a bearer credential, so this route never prerenders: a prerendered copy would
// ship the token in a static file.
export { previewPageLoad as load } from '@glw907/cairn-cms/stock/preview';

export const prerender = false;
