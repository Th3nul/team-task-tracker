import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'login'
  },
  {
    path: '',
    canActivate: [guestGuard], canActivateChild: [guestGuard], loadComponent: () =>
      import('./layouts/auth-layout/auth-layout')
        .then(m => m.AuthLayout),
    children: [
      {
        path: 'login',
        title: 'Login | Task Tracker',
        loadComponent: () =>
          import('./features/auth/login/login')
            .then(m => m.Login)
      },
      {
        path: 'register',
        title: 'Register | Task Tracker',
        loadComponent: () =>
          import('./features/auth/register/register')
            .then(m => m.Register)
      }
    ]
  },
  {
    path: '',
    canActivate: [authGuard], canActivateChild: [authGuard], loadComponent: () =>
      import('./layouts/main-layout/main-layout')
        .then(m => m.MainLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        title: 'Overview | Task Tracker',
        loadComponent: () =>
          import('./features/dashboard/dashboard')
            .then(m => m.Dashboard)
      },
      {
        path: 'workspaces',
        title: 'Workspaces | Task Tracker',
        loadComponent: () =>
          import('./features/workspaces/workspace-list')
            .then(m => m.WorkspaceList)
      },
      {
        path: 'workspaces/:workspaceId/projects',
        title: 'Projects | Task Tracker',
        loadComponent: () =>
          import('./features/projects/project-list')
            .then(m => m.ProjectList)
      },
      {
        path: 'workspaces/:workspaceId/members',
        title: 'Members | Task Tracker',
        loadComponent: () =>
          import('./features/members/member-list')
            .then(m => m.MemberList)
      },
      {
        path: 'workspaces/:workspaceId',
        title: 'Workspace | Task Tracker',
        loadComponent: () =>
          import('./features/workspaces/workspace-detail')
            .then(m => m.WorkspaceDetail)
      },
      {
        path: 'projects/:projectId',
        title: 'Project | Task Tracker',
        loadComponent: () =>
          import('./features/projects/project-detail')
            .then(m => m.ProjectDetail)
      },
      {
        path: 'projects/:projectId/board',
        title: 'Board | Task Tracker',
        loadComponent: () =>
          import('./features/board/board')
            .then(m => m.Board)
      },
      {
        path: 'projects/:projectId/tasks',
        title: 'Tasks | Task Tracker',
        loadComponent: () =>
          import('./features/tasks/task-list')
            .then(m => m.TaskList)
      },
      {
        path: 'profile',
        title: 'Profile | Task Tracker',
        loadComponent: () =>
          import('./features/profile/profile')
            .then(m => m.Profile)
      },
      {
        path: 'settings',
        title: 'Settings | Task Tracker',
        loadComponent: () =>
          import('./features/settings/settings')
            .then(m => m.Settings)
      },
      {
        path: '404',
        title: 'Page not found | Task Tracker',
        loadComponent: () =>
          import('./shared/components/not-found/not-found')
            .then(m => m.NotFound)
      }
    ]
  },
  {
    path: '**',
    redirectTo: '404'
  }
];
