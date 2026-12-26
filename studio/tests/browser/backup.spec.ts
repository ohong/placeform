import { expect, test } from '@playwright/test';

test('project JSON opens after review and leaves the current design in history', async ({
  page,
}) => {
  await Promise.all([
    page.waitForResponse('**/api/status'),
    page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001'),
  ]);
  const civic = page.getByRole('button', { name: /Civic Dune/ });
  const lantern = page.getByRole('button', { name: /Lantern Spine/ });
  const exports = page.getByRole('button', { name: 'Export', exact: true });
  await civic.click();
  await exports.click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Project specification/ }).click(),
  ]);
  await page.keyboard.press('Escape');
  await lantern.click();
  await exports.click();

  const open = page.getByRole('button', { name: 'Open project JSON' });
  await expect(open).toBeVisible();
  const [invalidPicker] = await Promise.all([
    page.waitForEvent('filechooser'),
    open.click(),
  ]);
  await invalidPicker.setFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  });
  await expect(
    page.getByRole('alert').filter({ hasText: /JSON file/ }),
  ).toBeInViewport();
  const choose = async () => {
    const [picker] = await Promise.all([
      page.waitForEvent('filechooser'),
      open.click(),
    ]);
    await picker.setFiles(await download.path());
    await expect(
      page.getByRole('heading', { name: 'Open Civic Dune?' }),
    ).toBeVisible();
  };
  await choose();
  await page.keyboard.press('Escape');
  await expect(open).toBeVisible();
  await choose();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(open).toBeVisible();
  await choose();
  await page.getByRole('button', { name: 'Open backup' }).click();
  await expect(civic).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Saved locally')).toBeVisible();
  await page.reload();
  await expect(civic).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Control+z');
  await expect(lantern).toHaveAttribute('aria-pressed', 'true');
});
