import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { JOBS_KEY, readSavedJobs } from '../../lib/cinematic';

test.beforeEach(async ({ context }) => {
  // Reject the first image locally. No upload or generation reaches a provider.
  await context.route('**/api/video*', (route) => {
    if (route.request().method() === 'POST')
      return route.fulfill({ status: 400, json: { error: 'Offline fixture' } });
    return route.fulfill({
      json: {
        model: {
          id: 'offline',
          pricing: [{ resolution: '768p', currency: 'usd', per_second: '0' }],
        },
        agreement: { accepted: true, version: 'local' },
      },
    });
  });
});

async function open(page: Page) {
  await page.goto(process.env.PLACEFORM_URL || 'http://localhost:3001');
  await expect(page.locator('.image-stage img')).toHaveAttribute(
    'src',
    /\.png$/,
  );
}

async function failTake(page: Page) {
  const [upload] = await Promise.all([
    page.waitForRequest(
      (r) => r.method() === 'POST' && r.url().endsWith('/api/video'),
    ),
    page.getByRole('button', { name: /Generate cinematic/ }).click(),
  ]);
  expect(upload.headers()['content-type']).toBe('image/png');
  await expect(
    page
      .locator('.film-settings')
      .getByText('Offline fixture', { exact: true }),
  ).toBeVisible();
  return upload.postDataBuffer();
}

async function download(page: Page, name: RegExp) {
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name }).click(),
  ]);
  return readFile(await file.path());
}

async function project(page: Page) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  const spec = await download(page, /Project specification/);
  await page.keyboard.press('Escape');
  return spec.toString();
}

async function restore(page: Page) {
  await page.getByRole('tab', { name: 'Film' }).click();
  await page
    .getByRole('button', { name: 'Load original settings' })
    .first()
    .click();
  await expect(page.getByText(/SAVED REFERENCE/)).toBeVisible();
  await page.getByText('Advanced controls', { exact: true }).click();
}

async function takeKeys(page: Page) {
  return page.evaluate(
    () =>
      new Promise<IDBValidKey[]>((resolve, reject) => {
        const open = indexedDB.open('placeform-media');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const keys = db
            .transaction('media')
            .objectStore('media')
            .getAllKeys();
          keys.onsuccess = () =>
            resolve(
              keys.result.filter(
                (key) => typeof key === 'string' && key.startsWith('intent-'),
              ),
            );
          keys.onerror = () => reject(keys.error);
          db.close();
        };
      }),
  );
}

for (const failure of ['quota', 'abort', 'history'] as const) {
  test(`film storage recovers from ${failure} without stranding frames`, async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('tab', { name: 'Film' }).click();
    await failTake(page);
    const keys = await takeKeys(page);
    expect(keys).toHaveLength(2);
    const history = () =>
      page.evaluate((key) => localStorage.getItem(key), JOBS_KEY);
    const original = await history();

    if (failure === 'history') {
      // A retry shares the first take's design. Only its new frame can be removed.
      await open(page);
      await restore(page);
      await page.evaluate((key) => {
        const save = Object.getOwnPropertyDescriptor(
          Storage.prototype,
          'setItem',
        )!;
        Storage.prototype.setItem = function (k, value) {
          if (k !== key) return save.value.call(this, k, value);
          Object.defineProperty(Storage.prototype, 'setItem', save);
          throw new DOMException('Film history full', 'QuotaExceededError');
        };
      }, JOBS_KEY);
    } else {
      await page.evaluate((mode) => {
        for (const method of ['add', 'put'] as const) {
          const save = IDBObjectStore.prototype[method];
          IDBObjectStore.prototype[method] = function (value, key) {
            if (typeof key !== 'string' || !key.endsWith(':spec'))
              return save.call(this, value, key);
            IDBObjectStore.prototype[method] = save;
            if (mode === 'quota')
              throw new DOMException('Full', 'QuotaExceededError');
            const request = save.call(this, value, key);
            // All requests succeed, then the transaction aborts without an error event.
            request.onsuccess = () => this.transaction.abort();
            return request;
          };
        }
      }, failure);
    }

    let uploads = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && r.url().endsWith('/api/video')) uploads++;
    });
    const generate = page.getByRole('button', { name: /Generate cinematic/ });
    await generate.click();
    await expect(page.locator('.film-settings [role=alert]')).toHaveText(
      failure === 'history'
        ? /Film history full/
        : /could not save the reference/,
    );
    await expect(generate).toBeEnabled();
    expect(uploads).toBe(0);
    expect(await takeKeys(page)).toEqual(keys);
    expect(await history()).toBe(original);
    await failTake(page);
    expect(uploads).toBe(1);
    expect(readSavedJobs(await history())).toHaveLength(2);
  });
}

test('another tab can reuse a revision number without changing a saved film', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000);
  const other = await context.newPage();
  await open(page);
  await open(other);
  await page.bringToFront();
  await page.getByRole('button', { name: /Folded Horizon/ }).click();
  await page.getByRole('button', { name: /Lantern Spine/ }).click();
  const original = await project(page);
  expect(JSON.parse(original)).toMatchObject({
    concept: 'D',
    revision: 3,
    hour: 15,
  });
  await page.getByRole('tab', { name: 'Film' }).click();
  const frame = await failTake(page);

  await other.bringToFront();
  await other.getByRole('button', { name: /Lantern Spine/ }).click();
  await other.getByRole('button', { name: 'Commands' }).click();
  const command = other.getByLabel('Design instruction');
  await command.fill('Set daylight to 19');
  await command.press('Enter');
  await command.press('Escape');
  expect(JSON.parse(await project(other))).toEqual({
    ...JSON.parse(original),
    hour: 19,
  });
  await other.getByRole('button', { name: /Civic Dune/ }).click();
  await restore(other);
  const archive = await JSZip.loadAsync(
    await download(other, /Export video task/),
  );
  expect(await archive.file('building-specification.json')!.async('text')).toBe(
    original,
  );
  expect(
    JSON.parse(await archive.file('shot.json')!.async('text')),
  ).toMatchObject({
    concept: 'D',
    revision: 3,
  });
  const exported = await archive.file('first-frame.png')!.async('nodebuffer');
  expect(frame && Buffer.compare(frame, exported)).toBe(0);
  expect(JSON.parse(await project(other))).toMatchObject({
    concept: 'C',
    revision: 4,
    hour: 19,
  });
});

test('retrying a legacy take cannot borrow the active revision', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('tab', { name: 'Film' }).click();
  await failTake(page);
  await page.evaluate((key) => {
    const [job] = JSON.parse(localStorage.getItem(key)!);
    delete job.revision;
    delete job.specKey;
    localStorage.setItem(key, JSON.stringify([job]));
  }, JOBS_KEY);
  await open(page);
  await restore(page);
  const task = page.getByRole('button', { name: /Export video task/ });
  await expect(task).toBeDisabled();
  await failTake(page);
  const jobs = readSavedJobs(
    await page.evaluate((key) => localStorage.getItem(key), JOBS_KEY),
  );
  expect(jobs).toHaveLength(2);
  expect(jobs[0].revision).toBeUndefined();
  expect(jobs[0].specKey).toBeUndefined();
  await open(page);
  await restore(page);
  await expect(
    page.getByText(/original revision is unavailable/),
  ).toBeVisible();
  await expect(task).toBeDisabled();
  await page
    .getByRole('button', { name: /Use selected concept image/ })
    .click();
  await expect(task).toBeEnabled();
});
