// Vinext declares "sharp" as unknown. The package import keeps Sharp's types.
import sharp from '#sharp';
import type { Plugin } from 'vite';
import { demoConcepts, demoThumbnail } from '../lib/demo-catalog';

/** Use the same previews in dev and in the static client build. */
export async function conceptThumbnails(): Promise<Plugin> {
  const previews = new Map<string, Buffer>();
  for (const { id, image } of demoConcepts) {
    const source = await sharp(`public${image}`)
      .resize({ height: 58 * 3 })
      .webp()
      .toBuffer();
    previews.set(demoThumbnail(id), source);
  }
  return {
    name: 'placeform:concept-thumbnails',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const preview = previews.get(req.url?.split('?')[0] || '');
        if (!preview) return next();
        res.setHeader('Content-Type', 'image/webp');
        res.end(preview);
      });
    },
    generateBundle() {
      if (this.environment.name !== 'client') return;
      for (const [url, source] of previews)
        this.emitFile({ type: 'asset', fileName: url.slice(1), source });
    },
  };
}
