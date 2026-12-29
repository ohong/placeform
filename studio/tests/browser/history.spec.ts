import { expect, test } from '@playwright/test';
import { demoConcept } from '../../lib/demo-catalog';

test('a restored design stays selected in Concepts, Film and the model', async ({
  page,
}) => {
  await page.route('**/api/video*', (route) =>
    route.fulfill({ status: 503, json: { error: 'Video is offline.' } }),
  );
  await Promise.all([
    page.waitForResponse('**/api/status'),
    page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001'),
  ]);

  const folded = page.getByRole('button', { name: /Folded Horizon/ });
  await folded.click();
  await page.getByRole('button', { name: /Civic Dune/ }).click();
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await page.getByRole('button', { name: /R2.*Folded Horizon/ }).click();
  await expect(folded).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('tab', { name: 'Film' }).click();
  await expect(
    page.getByRole('img', { name: 'Folded Horizon — cinematic reference' }),
  ).toHaveAttribute('src', demoConcept('B').image);

  await page.getByRole('tab', { name: 'Concepts' }).click();
  await page.getByRole('button', { name: 'View in 3D' }).click();
  await expect(
    page.getByRole('heading', { name: 'Folded Horizon' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByText('R4 · Current')).toBeVisible();
});
