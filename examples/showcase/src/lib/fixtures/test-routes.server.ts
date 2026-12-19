// The showcase's `/test/*` endpoints, which the e2e suite reads to see what the fake-github double
// recorded and what a media reference renders to. A made site has no such routes.
//
// Every endpoint 404s unless the dev backend is on. The dev-package import sits behind
// `__CAIRN_DEV_BUILD__`, the Vite define each branch reads directly, and is
// dynamic, so a default production build drops the body and the route answers 404 in a real deploy.
//
// WATCH: the unit test stubs the define as a runtime global, so only CI's grep of the default
// build's Worker bundle (the Build Output that `cf deploy --prebuilt` uploads) proves a default
// build drops the dev package. A handler added here must read `__CAIRN_DEV_BUILD__` itself before
// any dev-package import.
import { error, type RequestHandler } from '@sveltejs/kit';
import { createMediaResolver, type MediaEntry } from '@glw907/cairn-cms/media';
import { cairn } from '#site/cairn.config.js';
import { devBackendOptIn } from '@glw907/cairn-cms/internal';
import { env } from 'cloudflare:workers';

/**
 * Return one file's content off a branch in the fake-github double's in-memory repo, or 404 when
 * the file is absent. The media e2e reads the `media.json` committed beside an entry this way,
 * since the last-commit recorder captures only the `.md` file.
 */
export const branchFile: RequestHandler = async ({ url }) => {
  if (__CAIRN_DEV_BUILD__ && devBackendOptIn(env)) {
    const { committedFile } = await import('@glw907/cairn-cms-dev');
    const branch = url.searchParams.get('branch') ?? '';
    const path = url.searchParams.get('path') ?? '';
    const content = committedFile(branch, path);
    if (content === null) error(404, 'Not found');
    return Response.json({ branch, path, content });
  }
  error(404, 'Not found');
};

/**
 * Return the last commit the fake-github double recorded. The e2e reads it to check that the
 * editor is the commit's author and that the commit names no committer.
 */
export const lastCommit: RequestHandler = async () => {
  if (__CAIRN_DEV_BUILD__ && devBackendOptIn(env)) {
    const { lastRecordedCommit } = await import('@glw907/cairn-cms-dev');
    return Response.json(lastRecordedCommit());
  }
  error(404, 'Not found');
};

/**
 * Render a posted markdown body that carries a `media:` reference through the adapter, with the
 * posted media record laid over the committed manifest.
 * @remarks
 * It proves the render leg of the media slice: a `media:` handle becomes the `/media/...` path the
 * delivery route serves. The committed manifest is empty at build, so the in-flight upload's record
 * goes on top of it instead of waiting for the save to land.
 */
export const renderMedia: RequestHandler = async ({ request }) => {
  if (__CAIRN_DEV_BUILD__ && devBackendOptIn(env)) {
    const { body, record } = (await request.json()) as { body: string; record: MediaEntry };
    const manifest = { [record.hash]: record };
    const resolveMedia = createMediaResolver({ bucketBinding: 'MEDIA_BUCKET' }, manifest);
    const html = await cairn.rendering.render({ body, resolveMedia });
    return Response.json({ html });
  }
  error(404, 'Not found');
};
