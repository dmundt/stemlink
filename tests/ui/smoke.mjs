import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function prepareWorkspace(workspace) {
  const vault = join(workspace, 'notes');
  await mkdir(join(vault, 'permanent'), { recursive: true });
  await mkdir(join(vault, 'inbox'), { recursive: true });
  await writeFile(
    join(vault, '.stemlink.json'),
    JSON.stringify({ version: 1, inbox: 'inbox', notes: 'permanent' }),
  );
  await mkdir(join(workspace, 'inbox'), { recursive: true });
  await mkdir(join(workspace, 'permanent'), { recursive: true });
  await writeFile(
    join(workspace, '.stemlink.json'),
    JSON.stringify({ version: 1, inbox: 'inbox', notes: 'permanent' }),
  );
  await writeFile(
    join(vault, 'permanent', '202601011200-ui-fixture.md'),
    '---\ntitle: UI Fixture Note\ntags: []\n---\n\nFixture note.\n',
  );
}

export async function exerciseWorkbench(page, within) {
  const activity = page.getByRole('tab', { name: /Stemlink/ });
  await within(activity.waitFor({ timeout: 30_000 }), 45_000, 'Finding the Stemlink activity tab');
  const initialState = await within(
    page.locator('html').evaluate(({ ownerDocument }) => ({
      visibility: ownerDocument.visibilityState,
      focus: ownerDocument.hasFocus(),
    })),
    5_000,
    'Reading initial workbench state',
  );
  try {
    await within(activity.click(), 45_000, 'Selecting the Stemlink activity tab');
  } catch (error) {
    let tabs;
    try {
      tabs = await within(
        page.locator('[role="tab"]').evaluateAll((elements) =>
          elements.map((element) => ({
            label: element.getAttribute('aria-label'),
            title: element.getAttribute('title'),
            text: element.textContent?.trim(),
          })),
        ),
        5_000,
        'Reading activity tab diagnostics',
      );
    } catch (diagnosticError) {
      let state;
      try {
        const session = await within(
          page.context().newCDPSession(page),
          5_000,
          'Opening CDP session',
        );
        state = await within(
          session.send('Runtime.evaluate', {
            expression:
              'JSON.stringify({visibility: document.visibilityState, focus: document.hasFocus()})',
            returnByValue: true,
          }),
          5_000,
          'Reading workbench state',
        );
        await within(session.detach(), 5_000, 'Closing CDP session');
      } catch (stateError) {
        throw new AggregateError(
          [error, diagnosticError, stateError],
          `Could not diagnose the activity tab; initial state: ${JSON.stringify(initialState)}`,
          { cause: stateError },
        );
      }
      throw new AggregateError(
        [error, diagnosticError],
        `Could not diagnose the activity tab; initial state: ${JSON.stringify(initialState)}; workbench state: ${JSON.stringify(state)}`,
        { cause: diagnosticError },
      );
    }
    throw new Error(
      `Could not select the Stemlink activity tab: ${JSON.stringify({ initialState, tabs })}`,
      { cause: error },
    );
  }
  const vaults = page.getByRole('tree', { name: 'Vaults' });
  const rows = vaults.getByRole('treeitem');
  const notesLabel = page.getByText('notes', { exact: true });
  const notesVault = rows.filter({ has: notesLabel });
  const rootVault = rows.filter({ hasNot: notesLabel });
  const vaultHeader = page.locator('.pane-header').filter({ hasText: 'Vaults' }).first();
  const vaultActions = page.getByRole('toolbar', { name: 'Vaults actions' });
  const overflow = vaultActions.getByRole('button', { name: /More Actions/ });
  const firstVault = (name) =>
    within(
      vaults.getByRole('treeitem').first().filter({ hasText: name }).waitFor({ timeout: 10_000 }),
      15_000,
      `Waiting for ${name} to sort first`,
    );
  const menuOption = (title) => page.getByRole('menuitem', { name: title, exact: true });
  const sortDescription = (name) =>
    page.getByText(`Sort: ${name}`, { exact: true }).waitFor({ timeout: 10_000 });
  await firstVault(/^workspace/);
  await sortDescription('Discovery Time');
  await within(notesVault.click({ timeout: 10_000 }), 15_000, 'Selecting the notes vault');
  await notesVault.and(page.locator('[aria-selected="true"]')).waitFor({ timeout: 10_000 });
  await vaultHeader.hover();
  const actionIcons = await vaultActions.evaluate((toolbar) =>
    [...toolbar.querySelectorAll('.action-label')].map((action) => ({
      label: action.getAttribute('aria-label'),
      classes: action.className,
    })),
  );
  const vaultIcons = actionIcons
    .map(({ classes }) => classes.match(/\bcodicon-(folder-opened|new-folder)\b/)?.[1])
    .filter(Boolean);
  assert.deepEqual(vaultIcons, ['folder-opened', 'new-folder'], JSON.stringify(actionIcons));
  await notesVault
    .locator('.custom-view-tree-node-item-icon.codicon-briefcase')
    .waitFor({ timeout: 10_000 });
  await rootVault
    .locator('.custom-view-tree-node-item-icon.codicon-briefcase')
    .waitFor({ timeout: 10_000 });
  const note = page.getByRole('treeitem', { name: '202601011200-ui-fixture.md' });
  await note.locator('.custom-view-tree-node-item-icon.codicon-note').waitFor({ timeout: 10_000 });
  for (const [next, first] of [
    ['Name', /^notes/],
    ['Path', /^workspace/],
    ['Discovery Time', /^workspace/],
  ]) {
    await within(overflow.click(), 15_000, 'Opening the Vaults sort menu');
    const option = menuOption(`Sort by ${next}`);
    const focusedOption = option.and(page.locator(':focus'));
    const menuItemCount = await page.getByRole('menuitem').count();
    for (let step = 0; step < menuItemCount && !(await focusedOption.count()); step++)
      await page.keyboard.press('ArrowDown');
    assert.equal(await focusedOption.count(), 1, `${next} sort option did not receive focus`);
    await page.keyboard.press('Enter');
    await option.waitFor({ state: 'hidden', timeout: 10_000 });
    await firstVault(first);
    await sortDescription(next);
    assert.equal(await notesVault.getAttribute('aria-selected'), 'true');
    assert.notEqual(await rootVault.getAttribute('aria-selected'), 'true');
  }
  await within(note.waitFor({ timeout: 30_000 }), 45_000, 'Finding the fixture note');
  await within(note.click(), 45_000, 'Opening the fixture note');
  await within(
    page.getByRole('tab', { name: /202601011200-ui-fixture\.md/ }).waitFor({ timeout: 30_000 }),
    45_000,
    'Finding the fixture editor',
  );
}
