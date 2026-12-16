import {
  test,
  expect as baseExpect,
  type Page,
  type Locator
} from '@playwright/test';

import { randomUUID } from 'node:crypto';

const expect = baseExpect.configure({ timeout: 30000 });

async function login(page: Page) {
  await page.goto('/login');

  await page.locator('input[type="email"]')
    .fill(process.env.E2E_EMAIL!);

  await page.locator('input[type="password"]')
    .fill(process.env.E2E_PASSWORD!);

  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard/, {
    timeout: 30000
  });
}

function button(page: Page, name: string) {
  return page.getByRole('button', {
    name,
    exact: true
  });
}

function heading(page: Page, name: string) {
  return page.getByRole('heading', {
    name,
    exact: true
  });
}

function workspaceCard(page: Page, name: string) {
  return page.locator('.workspace-card').filter({
    has: heading(page, name)
  });
}

function projectCard(page: Page, name: string) {
  return page.locator('.project-card').filter({
    has: heading(page, name)
  });
}

function taskRow(page: Page, title: string) {
  return page.locator('.task-row').filter({
    has: page.getByText(title, { exact: true })
  });
}

function boardColumn(page: Page, name: string) {
  return page.locator('.kanban-column').filter({
    has: heading(page, name)
  });
}

async function submitForm(page: Page, nameField: string) {
  const field = page.locator(nameField);

  const form = field.locator('xpath=ancestor::form[1]');

  await form.locator('button[type="submit"]').click();

  await expect(field).toBeHidden({
    timeout: 30000
  });
}

async function confirmDelete(
  page: Page,
  action: Locator,
  deleted: () => Promise<void>
) {
  const nativeDialog = async (dialog: any) => {
    if (
      dialog.type() === 'confirm' &&
      /delete|remove/i.test(dialog.message())
    ) {
      await dialog.accept();
    } else {
      await dialog.dismiss();
    }
  };

  page.on('dialog', nativeDialog);

  try {
    await action.click();

    const confirmation = page.locator(
      '[role="dialog"], [role="alertdialog"]'
    ).getByRole('button', {
      name: /^(delete( workspace| project| task| column)?|confirm|yes,? delete)$/i
    });

    await Promise.race([
      confirmation.waitFor({
        state: 'visible',
        timeout: 30000
      }),
      deleted()
    ]);

    if (await confirmation.isVisible()) {
      await confirmation.click();
    }

    await deleted();

  } finally {
    page.off('dialog', nativeDialog);
  }
}

test('Full workspace, project, task and Kanban lifecycle', async ({ page }) => {
  test.setTimeout(420000);

  const suffix = randomUUID().slice(0, 8);

  const workspace = `E2E Workspace ${suffix}`;
  const editedWorkspace = `${workspace} Updated`;

  const project = `E2E Project ${suffix}`;
  const editedProject = `${project} Updated`;

  const task = `E2E Task ${suffix}`;
  const editedTask = `${task} Updated`;

  const column = `Review ${suffix}`;
  const editedColumn = `QA ${suffix}`;

  let workspacePath = '';
  let projectPath = '';
  let projectsPath = '';

  console.log(`Temporary workspace: ${workspace}`);
  console.log(`Updated workspace name: ${editedWorkspace}`);

  await test.step('01 - Authenticate test user', async () => {
    await login(page);
  });

  await test.step('02 - Create workspace', async () => {
    await page.goto('/workspaces');

    await button(page, 'New workspace').click();

    await page.locator('#workspace-name').fill(workspace);

    await page.locator('#workspace-description')
      .fill('Temporary automated testing workspace');

    await submitForm(page, '#workspace-name');

    await page.goto('/workspaces');

    const card = workspaceCard(page, workspace);

    await expect(card).toBeVisible();

    workspacePath = (await card.getAttribute('href'))!;

    expect(workspacePath).toMatch(/^\/workspaces\/[^/]+$/);
  });

  await test.step('03 - Search workspace', async () => {
    const search = page.getByRole('searchbox', {
      name: 'Search workspaces'
    });

    await search.fill(`NONEXISTENT-${suffix}`);

    await expect(heading(page, 'No matching workspaces'))
      .toBeVisible();

    await search.fill(workspace);

    await expect(workspaceCard(page, workspace))
      .toBeVisible();

    await search.clear();
  });

  await test.step('04 - Update workspace', async () => {
    await workspaceCard(page, workspace).click();

    await expect(heading(page, workspace)).toBeVisible();

    await button(page, 'Edit workspace').click();

    await page.locator('#workspace-name')
      .fill(editedWorkspace);

    await page.locator('#workspace-description')
      .fill('Updated E2E workspace description');

    await submitForm(page, '#workspace-name');

    await expect(heading(page, editedWorkspace))
      .toBeVisible();

    await page.reload();

    await expect(heading(page, editedWorkspace))
      .toBeVisible();
  });

  await test.step('05 - Create project', async () => {
    projectsPath = `${workspacePath}/projects`;

    await page.goto(projectsPath);

    await button(page, 'New project').click();

    await page.locator('#project-name').fill(project);

    await page.locator('#project-description')
      .fill('Temporary automated testing project');

    await submitForm(page, '#project-name');

    await page.goto(projectsPath);

    const card = projectCard(page, project);

    await expect(card).toBeVisible();

    projectPath = (await card.getAttribute('href'))!;

    expect(projectPath).toMatch(/^\/projects\/[^/]+$/);
  });

  await test.step('06 - Search project', async () => {
    const search = page.getByRole('searchbox', {
      name: 'Search projects'
    });

    await search.fill(`NONEXISTENT-${suffix}`);

    await expect(heading(page, 'No matching projects'))
      .toBeVisible();

    await search.fill(project);

    await expect(projectCard(page, project))
      .toBeVisible();

    await search.clear();
  });

  await test.step('07 - Update project', async () => {
    await projectCard(page, project).click();

    await expect(heading(page, project)).toBeVisible();

    await button(page, 'Edit project').click();

    await page.locator('#project-name')
      .fill(editedProject);

    await page.locator('#project-description')
      .fill('Updated E2E project description');

    await submitForm(page, '#project-name');

    await expect(heading(page, editedProject))
      .toBeVisible();

    await page.reload();

    await expect(heading(page, editedProject))
      .toBeVisible();
  });

  await test.step('08 - Verify default Kanban columns', async () => {
    await page.goto(`${projectPath}/board`);

    await expect(heading(page, 'Kanban board'))
      .toBeVisible();

    for (const name of ['To Do', 'In Progress', 'Done']) {
      await expect(boardColumn(page, name))
        .toBeVisible();
    }
  });

  await test.step('09 - Create task', async () => {
    await page.goto(`${projectPath}/tasks`);

    await button(page, '+ New task').click();

    await page.locator('#task-title').fill(task);

    await page.locator('#task-description')
      .fill('Temporary E2E task description');

    await page.locator('#task-priority')
      .selectOption('HIGH');

    await page.locator('#task-column')
      .selectOption({ label: 'To Do' });

    await submitForm(page, '#task-title');

    const row = taskRow(page, task);

    await expect(row).toBeVisible();

    await expect(row.locator('.priority-badge'))
      .toHaveText('HIGH');

    await expect(row.locator('.column-badge'))
      .toHaveText('To Do');
  });

  await test.step('10 - Update task', async () => {
    await taskRow(page, task)
      .getByRole('button', {
        name: `Edit ${task}`,
        exact: true
      }).click();

    await page.locator('#task-title').fill(editedTask);

    await page.locator('#task-description')
      .fill('Updated E2E task description');

    await page.locator('#task-priority')
      .selectOption('URGENT');

    await submitForm(page, '#task-title');

    const row = taskRow(page, editedTask);

    await expect(row).toBeVisible();

    await expect(row.locator('.priority-badge'))
      .toHaveText('URGENT');

    await page.reload();

    await expect(taskRow(page, editedTask))
      .toBeVisible();
  });

  await test.step('11 - Task search and priority filters', async () => {
    const search = page.locator('#task-search');
    const priority = page.locator('#priority-filter');

    await search.fill(`NONEXISTENT-${suffix}`);

    await expect(heading(page, 'No matching tasks'))
      .toBeVisible();

    await search.fill(editedTask);

    await expect(taskRow(page, editedTask))
      .toBeVisible();

    await search.clear();

    await priority.selectOption('LOW');

    await expect(heading(page, 'No matching tasks'))
      .toBeVisible();

    await priority.selectOption('URGENT');

    await expect(taskRow(page, editedTask))
      .toBeVisible();

    await priority.selectOption('ALL');
  });

  await test.step('12 - Create Kanban column', async () => {
    await page.goto(`${projectPath}/board`);

    await button(page, '+ Column').click();

    await page.locator('#column-name').fill(column);

    await submitForm(page, '#column-name');

    await expect(boardColumn(page, column))
      .toBeVisible();
  });

  await test.step('13 - Rename Kanban column', async () => {
    await boardColumn(page, column)
      .getByRole('button', {
        name: 'Rename',
        exact: true
      }).click();

    await page.locator('#column-name')
      .fill(editedColumn);

    await submitForm(page, '#column-name');

    await expect(boardColumn(page, editedColumn))
      .toBeVisible();

    await expect(boardColumn(page, column))
      .toHaveCount(0);
  });

  await test.step('14 - Move task between columns', async () => {
    const source = boardColumn(page, 'To Do');

    await expect(source.getByRole('heading', {
      name: editedTask,
      exact: true
    })).toBeVisible();

    await source.getByRole('combobox', {
      name: `Move ${editedTask}`,
      exact: true
    }).selectOption({ label: editedColumn });

    await expect(
      boardColumn(page, editedColumn)
        .getByRole('heading', {
          name: editedTask,
          exact: true
        })
    ).toBeVisible();

    await expect(
      source.getByRole('heading', {
        name: editedTask,
        exact: true
      })
    ).toHaveCount(0);
  });

  await test.step('15 - Verify Kanban persistence', async () => {
    await page.reload();

    await expect(
      boardColumn(page, editedColumn)
        .getByRole('heading', {
          name: editedTask,
          exact: true
        })
    ).toBeVisible();

    await boardColumn(page, editedColumn)
      .getByRole('combobox', {
        name: `Move ${editedTask}`,
        exact: true
      }).selectOption({ label: 'Done' });

    await expect(
      boardColumn(page, 'Done')
        .getByRole('heading', {
          name: editedTask,
          exact: true
        })
    ).toBeVisible();
  });

  await test.step('16 - Delete temporary Kanban column', async () => {
    const target = boardColumn(page, editedColumn);

    await expect(target).toBeVisible();

    await confirmDelete(
      page,
      target.getByRole('button', {
        name: 'Delete',
        exact: true
      }),
      async () => {
        await expect(target).toHaveCount(0, {
          timeout: 30000
        });
      }
    );

    await page.reload();

    await expect(boardColumn(page, 'Done'))
      .toBeVisible();

    await expect(target).toHaveCount(0);
  });

  await test.step('17 - Delete temporary task', async () => {
    await page.goto(`${projectPath}/tasks`);

    const row = taskRow(page, editedTask);

    await expect(row).toBeVisible();

    await expect(row.locator('.column-badge'))
      .toHaveText('Done');

    await confirmDelete(
      page,
      row.getByRole('button', {
        name: `Delete ${editedTask}`,
        exact: true
      }),
      async () => {
        await expect(heading(page, 'No tasks yet'))
          .toBeVisible({ timeout: 30000 });
      }
    );

    await page.reload();

    await expect(heading(page, 'No tasks yet'))
      .toBeVisible();

    await expect(taskRow(page, editedTask))
      .toHaveCount(0);
  });

  await test.step('18 - Delete temporary project', async () => {
    await page.goto(projectPath);

    await expect(heading(page, editedProject))
      .toBeVisible();

    await confirmDelete(
      page,
      button(page, 'Delete project'),
      async () => {
        await expect(page).toHaveURL(
          url => url.pathname !== projectPath,
          { timeout: 30000 }
        );
      }
    );

    await page.goto(projectsPath);

    await expect(heading(page, 'No projects yet'))
      .toBeVisible();

    await expect(projectCard(page, editedProject))
      .toHaveCount(0);
  });

  await test.step('19 - Delete temporary workspace', async () => {
    await page.goto(workspacePath);

    await expect(heading(page, editedWorkspace))
      .toBeVisible();

    await confirmDelete(
      page,
      button(page, 'Delete workspace'),
      async () => {
        await expect(page).toHaveURL(
          url => url.pathname !== workspacePath,
          { timeout: 30000 }
        );
      }
    );

    await page.goto('/workspaces');

    await page.getByRole('searchbox', {
      name: 'Search workspaces'
    }).fill(editedWorkspace);

    await expect(
      heading(page, 'No matching workspaces')
        .or(heading(page, 'No workspaces yet'))
    ).toBeVisible();

    await expect(workspaceCard(page, editedWorkspace))
      .toHaveCount(0);
  });

  console.log('All 19 lifecycle steps completed.');
  console.log('Temporary test records deleted successfully.');
});