import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import JSZip from 'jszip';
import { demoConcept } from '../../lib/demo-catalog';

test('review and film ZIPs preserve the same selected design offline', async ({
  page,
}) => {
  await page.route('**/api/video*', (route) =>
    route.fulfill({ status: 503, json: { error: 'Video is offline.' } }),
  );
  await Promise.all([
    page.waitForResponse('**/api/status'),
    page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001'),
  ]);
  const archive = async (name: RegExp) => {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name }).click(),
    ]);
    return JSZip.loadAsync(await readFile(await file.path()));
  };

  const lantern = demoConcept('D');
  await page.getByRole('button', { name: /Lantern Spine/ }).click();
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const review = await archive(/Architectural review package/);
  const spec = await review.file('building-specification.json')!.async('text');
  expect(JSON.parse(spec)).toMatchObject({ concept: lantern.id });
  const reference = await review
    .file('concepts/D-reference.png')!
    .async('uint8array');
  const original = await readFile(
    new URL(`../../public${lantern.image}`, import.meta.url),
  );
  expect(Buffer.compare(reference, original)).toBe(0);
  await page.keyboard.press('Escape');

  await page.getByRole('tab', { name: 'Film' }).click();
  await page.getByText('Advanced controls', { exact: true }).click();
  const film = await archive(/Export video task/);
  expect(await film.file('building-specification.json')!.async('text')).toBe(
    spec,
  );
  expect(film.file('first-frame.png')).not.toBeNull();
  expect(JSON.parse(await film.file('shot.json')!.async('text'))).toMatchObject(
    {
      source: 'concept',
      concept: lantern.id,
    },
  );
});

test('switching models during review export cancels the ZIP and keeps JSON available', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await Promise.all([
    page.waitForResponse('**/api/status'),
    page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001'),
  ]);
  await page.getByRole('button', { name: /Lantern Spine/ }).click();
  await page.getByRole('button', { name: 'View in 3D' }).click();
  const camera = page.getByRole('combobox', { name: 'Camera' });
  await expect(camera).toBeEnabled({ timeout: 45_000 });

  const held = Promise.withResolvers<void>();
  const reference = demoConcept('D').image;
  await page.route(`**${reference}`, async (route) => {
    if (route.request().resourceType() === 'fetch') await held.promise;
    await route.continue();
  });
  const downloads: string[] = [];
  page.on('download', (file) => downloads.push(file.suggestedFilename()));
  const open = page.getByRole('button', { name: 'Export', exact: true });
  await open.click();
  try {
    await Promise.all([
      page.waitForRequest(
        (r) => r.resourceType() === 'fetch' && r.url().endsWith(reference),
      ),
      page
        .getByRole('button', { name: /Architectural review package/ })
        .click(),
    ]);
    await page.keyboard.press('Escape');
    await page.getByRole('combobox', { name: 'Direction' }).selectOption('C');
    await expect(camera).toBeEnabled({ timeout: 45_000 });
    await open.click();
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Project specification/ }).click(),
    ]);
    expect(JSON.parse(await readFile(await file.path(), 'utf8'))).toMatchObject(
      { concept: 'C', revision: 3 },
    );
    await page.keyboard.press('Escape');
  } finally {
    held.resolve();
  }
  await expect(
    page.getByText(/The model changed or is unavailable/),
  ).toBeVisible();
  await expect(page.locator('.busy-indicator')).toBeHidden();
  expect(downloads).toHaveLength(1);
});
