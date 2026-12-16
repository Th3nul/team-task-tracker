import {
  test,
  expect as baseExpect,
  type Page
} from '@playwright/test';

import { randomUUID } from 'node:crypto';

const expect = baseExpect.configure({
  timeout: 30000
});

type Role = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';

type Session = {
  base: string;
  authorization: string;
};

async function login(
  page: Page,
  email: string,
  password: string
): Promise<Session> {

  await page.goto('/login');

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('button[type="submit"]').click();

  await expect(page).toHaveURL(/\/dashboard/);

  const [request] = await Promise.all([
    page.waitForRequest(request =>
      request.method() === 'GET' &&
      /\/api\/v1\/workspaces\/?$/.test(
        new URL(request.url()).pathname
      ),
      { timeout: 30000 }
    ),
    page.goto('/workspaces')
  ]);

  const url = new URL(request.url());

  if (
    !['localhost', '127.0.0.1', '[::1]']
      .includes(url.hostname)
  ) {
    throw new Error('Only local APIs are permitted.');
  }

  const authorization =
    await request.headerValue('authorization');

  expect(
    Boolean(authorization?.startsWith('Bearer '))
  ).toBeTruthy();

  return {
    base: url.origin + '/api/v1',
    authorization: authorization!
  };
}

async function api(
  session: Session,
  method: string,
  path: string,
  body?: unknown,
  expected?: number
): Promise<any> {

  const response = await fetch(
    session.base + path,
    {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
      headers: {
        Authorization: session.authorization,
        'Content-Type': 'application/json'
      },
      body: body === undefined
        ? undefined
        : JSON.stringify(body)
    }
  );

  console.log(
    `${method} ${path} -> HTTP ${response.status}`
  );

  if (expected !== undefined) {
    expect(
      response.status,
      `${method} ${path}`
    ).toBe(expected);
  } else {
    expect(
      response.ok,
      `${method} ${path}: HTTP ${response.status}`
    ).toBeTruthy();
  }

  if (response.status === 204 || !response.ok) {
    return null;
  }

  const data = await response.text();

  return data ? JSON.parse(data) : null;
}

async function checkButton(
  page: Page,
  name: string,
  allowed: boolean
) {
  const button = page.getByRole('button', {
    name,
    exact: true
  });

  if (allowed) {
    await expect(button).toBeVisible();
  } else {
    await expect(button).toHaveCount(0);
  }
}

async function verifyUI(
  page: Page,
  workspaceId: string,
  projectId: string,
  workspaceName: string,
  projectName: string,
  role: Role
) {

  const manager = role === 'OWNER' || role === 'ADMIN';
  const writer = manager || role === 'MEMBER';

  await page.goto(`/workspaces/${workspaceId}`);

  await expect(page.getByRole('heading', {
    name: workspaceName,
    exact: true
  })).toBeVisible();

  await expect(
    page.locator('.workspace-heading .role-badge')
  ).toHaveText(role);

  await checkButton(page, 'Edit workspace', manager);

  await checkButton(
    page,
    'Delete workspace',
    role === 'OWNER'
  );

  await page.goto(`/projects/${projectId}`);

  await expect(page.getByRole('heading', {
    name: projectName,
    exact: true
  })).toBeVisible();

  await expect(
    page.locator('.project-heading .role-badge')
  ).toHaveText(role);

  await checkButton(page, 'Edit project', manager);
  await checkButton(page, 'Delete project', manager);

  await page.goto(`/projects/${projectId}/board`);

  await expect(
    page.locator('.kanban-board')
  ).toBeVisible();

  await expect(
    page.locator('.board-summary')
  ).toContainText(`Role: ${role}`);

  await checkButton(page, '+ Column', manager);
  await checkButton(page, '+ New task', writer);

  if (!writer) {
    await expect(page.getByText(
      'You have read-only access to this board.',
      { exact: true }
    )).toBeVisible();
  }

  await page.goto(
    `/workspaces/${workspaceId}/members`
  );

  await expect(
    page.locator('.permission-note .role-badge')
  ).toHaveText(role);

  await checkButton(
    page,
    '+ Add member',
    manager
  );

  if (manager) {

    await page.getByRole('button', {
      name: '+ Add member',
      exact: true
    }).click();

    const roles = await page.locator(
      '#member-role option'
    ).evaluateAll(options =>
      options.map(option =>
        (option as HTMLOptionElement).value
      )
    );

    expect(roles).toEqual(
      role === 'OWNER'
        ? ['ADMIN', 'MEMBER', 'VIEWER']
        : ['MEMBER', 'VIEWER']
    );

    await page.getByRole('button', {
      name: 'Cancel',
      exact: true
    }).click();
  }

  console.log(`${role} UI PERMISSIONS VERIFIED`);
}

test('Complete RBAC security regression', async ({ browser }) => {

  test.setTimeout(600000);

  const ownerContext = await browser.newContext({
    baseURL: 'http://localhost:4200'
  });

  const userContext = await browser.newContext({
    baseURL: 'http://localhost:4200'
  });

  const ownerPage = await ownerContext.newPage();
  const userPage = await userContext.newPage();

  const suffix = randomUUID().slice(0, 8);

  const workspaceName = `RBAC Workspace ${suffix}`;
  const projectName = `RBAC Project ${suffix}`;

  let workspaceId = '';
  let projectId = '';

  try {

    const owner = await login(
      ownerPage,
      process.env.RBAC_OWNER_EMAIL!,
      process.env.RBAC_OWNER_PASSWORD!
    );

    const user = await login(
      userPage,
      process.env.RBAC_USER_EMAIL!,
      process.env.RBAC_USER_PASSWORD!
    );

    expect(owner.base).toBe(user.base);

    expect(
      owner.authorization === user.authorization
    ).toBe(false);

    const workspace = await api(
      owner, 'POST', '/workspaces',
      {
        name: workspaceName,
        description: 'Temporary RBAC workspace'
      }
    );

    workspaceId = workspace.id;

    expect(workspace.name).toBe(workspaceName);

    const workspacePath = `/workspaces/${workspaceId}`;
    const membersPath = `${workspacePath}/members`;

    console.log(`TEST WORKSPACE: ${workspaceName}`);

    const project = await api(
      owner, 'POST',
      `${workspacePath}/projects`,
      {
        name: projectName,
        description: 'Temporary RBAC project'
      }
    );

    projectId = project.id;

    const projectPath = `/projects/${projectId}`;
    const tasksPath = `${projectPath}/tasks`;

    const columns = await api(
      owner, 'GET',
      `${projectPath}/columns`
    );

    const todo = columns.find(
      (column: any) => column.name === 'To Do'
    );

    const done = columns.find(
      (column: any) => column.name === 'Done'
    );

    expect(todo).toBeTruthy();
    expect(done).toBeTruthy();

    const taskRequest = {
      projectId,
      columnId: todo.id,
      position: 0,
      title: `RBAC Task ${suffix}`,
      description: 'RBAC security testing',
      priority: 'MEDIUM',
      assigneeId: null,
      dueDate: null
    };

    const task = await api(
      owner, 'POST', '/tasks', taskRequest
    );

    const members = await api(
      owner, 'GET', membersPath
    );

    const ownerMember = members.find(
      (member: any) => member.role === 'OWNER'
    );

    expect(ownerMember).toBeTruthy();

    await test.step('01 - OWNER permissions', async () => {

      await verifyUI(
        ownerPage,
        workspaceId,
        projectId,
        workspaceName,
        projectName,
        'OWNER'
      );

      await api(
        owner,
        'PATCH',
        `${membersPath}/${ownerMember.userId}/role`,
        { role: 'MEMBER' },
        403
      );

      console.log('OWNER PROTECTION PASSED');
    });

    await test.step('02 - Non-member isolation', async () => {

      for (const path of [
        workspacePath,
        membersPath,
        projectPath,
        tasksPath,
        `${projectPath}/columns`,
        `/tasks/${task.id}`
      ]) {
        await api(user, 'GET', path, undefined, 403);
      }

      await api(
        user, 'POST', '/tasks',
        taskRequest, 403
      );

      console.log('NON-MEMBER ISOLATION PASSED');
    });

    const member = await api(
      owner,
      'POST',
      `${membersPath}/by-email`,
      {
        email: process.env.RBAC_USER_EMAIL,
        role: 'VIEWER'
      }
    );

    const memberPath =
      `${membersPath}/${member.userId}`;

    await test.step('03 - VIEWER permissions', async () => {

      await verifyUI(
        userPage,
        workspaceId,
        projectId,
        workspaceName,
        projectName,
        'VIEWER'
      );

      await api(user, 'GET', tasksPath);

      await api(
        user, 'POST', '/tasks',
        taskRequest, 403
      );

      await api(
        user, 'PUT', `/tasks/${task.id}`,
        taskRequest, 403
      );

      await api(
        user, 'DELETE',
        `${tasksPath}/${task.id}`,
        undefined, 403
      );

      await api(
        user, 'PUT', workspacePath,
        { name: workspaceName }, 403
      );

      await api(
        user, 'PUT', projectPath,
        { name: projectName }, 403
      );

      await api(
        user, 'PATCH',
        `${memberPath}/role`,
        { role: 'ADMIN' }, 403
      );

      console.log('VIEWER SECURITY PASSED');
    });

    await test.step('04 - MEMBER permissions', async () => {

      await api(
        owner, 'PATCH',
        `${memberPath}/role`,
        { role: 'MEMBER' }
      );

      await verifyUI(
        userPage,
        workspaceId,
        projectId,
        workspaceName,
        projectName,
        'MEMBER'
      );

      const memberTask = await api(
        user, 'POST', '/tasks',
        {
          ...taskRequest,
          position: 1,
          title: `Member Task ${suffix}`
        }
      );

      const moved = await api(
        user,
        'PUT',
        `/tasks/${memberTask.id}`,
        {
          ...taskRequest,
          columnId: done.id,
          position: 0,
          title: `Updated Member Task ${suffix}`
        }
      );

      expect(moved.columnId).toBe(done.id);

      await api(
        user, 'DELETE',
        `${tasksPath}/${memberTask.id}`,
        undefined, 403
      );

      await api(
        user, 'POST', '/columns',
        {
          projectId,
          name: 'Forbidden column',
          position: columns.length
        },
        403
      );

      await api(
        user, 'PUT', projectPath,
        { name: projectName }, 403
      );

      await api(
        user, 'PATCH',
        `${memberPath}/role`,
        { role: 'ADMIN' }, 403
      );

      await api(
        owner, 'DELETE',
        `${tasksPath}/${memberTask.id}`
      );

      console.log('MEMBER SECURITY PASSED');
    });

    await test.step('05 - ADMIN permissions', async () => {

      await api(
        owner, 'PATCH',
        `${memberPath}/role`,
        { role: 'ADMIN' }
      );

      await verifyUI(
        userPage,
        workspaceId,
        projectId,
        workspaceName,
        projectName,
        'ADMIN'
      );

      await api(
        user, 'PUT', workspacePath,
        {
          name: workspaceName,
          description: 'Updated by admin'
        }
      );

      await api(
        user, 'PUT', projectPath,
        {
          name: projectName,
          description: 'Updated by admin'
        }
      );

      const adminColumn = await api(
        user, 'POST', '/columns',
        {
          projectId,
          name: `Admin Column ${suffix}`,
          position: columns.length
        }
      );

      await api(
        user, 'DELETE',
        `${projectPath}/columns/${adminColumn.id}`
      );

      const adminTask = await api(
        user, 'POST', '/tasks',
        {
          ...taskRequest,
          position: 1,
          title: `Admin Task ${suffix}`
        }
      );

      await api(
        user, 'DELETE',
        `${tasksPath}/${adminTask.id}`
      );

      await api(
        user, 'DELETE',
        workspacePath,
        undefined, 403
      );

      await api(
        user, 'PATCH',
        `${membersPath}/${ownerMember.userId}/role`,
        { role: 'MEMBER' }, 403
      );

      await api(
        user, 'DELETE',
        `${membersPath}/${ownerMember.userId}`,
        undefined, 403
      );

      console.log('ADMIN SECURITY PASSED');
    });

    await test.step('06 - Membership revocation', async () => {

      await api(owner, 'DELETE', memberPath);

      await api(
        user, 'GET',
        workspacePath,
        undefined, 403
      );

      await api(
        user, 'GET',
        tasksPath,
        undefined, 403
      );

      await api(
        user, 'PUT',
        `/tasks/${task.id}`,
        taskRequest, 403
      );

      await userPage.goto(`${projectPath}/board`);

      await expect(userPage.getByRole('heading', {
        name: 'Unable to load board',
        exact: true
      })).toBeVisible();

      console.log('MEMBERSHIP REVOCATION PASSED');
    });

    await test.step('07 - Cleanup', async () => {

      await api(
        owner, 'DELETE',
        `${tasksPath}/${task.id}`
      );

      await api(owner, 'DELETE', projectPath);
      await api(owner, 'DELETE', workspacePath);

      await api(
        owner, 'GET',
        workspacePath,
        undefined, 404
      );

      console.log('TEMPORARY RECORDS DELETED');
    });

    console.log('ALL RBAC SECURITY CHECKS PASSED');

  } catch (error) {

    console.log(`Review workspace: ${workspaceName}`);
    console.log(`Workspace ID: ${workspaceId}`);
    console.log(`Project ID: ${projectId}`);

    throw error;

  } finally {

    await ownerContext.close();
    await userContext.close();
  }
});