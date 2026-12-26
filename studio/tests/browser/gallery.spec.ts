import { expect, test } from '@playwright/test';
import { demoConcepts } from '../../lib/demo-catalog';

test('only selected concepts request their original PNGs', async ({ page }) => {
  const originals = new Set<string>();
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (demoConcepts.some((concept) => concept.image === path))
      originals.add(path);
  });
  await Promise.all([
    page.waitForResponse('**/api/status'),
    page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001'),
  ]);

  const tiles = page.locator('.tile-preview img');
  await expect(tiles).toHaveCount(demoConcepts.length);
  await tiles.evaluateAll((images: HTMLImageElement[]) =>
    Promise.all(images.map((image) => image.decode())),
  );
  const stage = page.locator('.image-stage img');
  const selected: string[] = [];
  for (const concept of demoConcepts) {
    if (selected.length)
      await page
        .getByRole('button', { name: new RegExp(concept.name) })
        .click();
    await expect(stage).toHaveAttribute('src', concept.image);
    await stage.evaluate((image: HTMLImageElement) => image.decode());
    selected.push(concept.image);
    expect([...originals]).toEqual(selected);
  }

  await expect(page.getByText('Saved locally')).toBeVisible();
  originals.clear();
  await page.reload();
  const saved = selected[selected.length - 1];
  await expect(stage).toHaveAttribute('src', saved);
  await stage.evaluate((image: HTMLImageElement) => image.decode());
  expect([...originals].filter((image) => image !== saved)).toEqual([]);
});
