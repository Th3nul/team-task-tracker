import { Injectable, inject } from '@angular/core';
import { defer, finalize, shareReplay, tap, throwError, type Observable } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { ApiService } from './api.service';
import { Workspace, WorkspaceRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  private readonly api = inject(ApiService);

  private readonly auth = inject(AuthService);
  private pending?: {
    userId: string;
    version: number;
    stream: Observable<Workspace[]>;
  };

  getWorkspaces(): Observable<Workspace[]> {
    const userId = this.auth.userId();
    const version = this.auth.identityVersion?.() ?? 0;
    return defer(() => {
      if (this.auth.userId() !== userId || (this.auth.identityVersion?.() ?? 0) !== version) {
        return throwError(() => new Error('Authentication context changed'));
      }
      if (!userId) {
        return throwError(() => new Error('Authentication required'));
      }
      if (this.pending?.userId === userId && this.pending.version === version) {
        return this.pending.stream;
      }
      const stream: Observable<Workspace[]> = defer(() =>
        this.api.get<Workspace[]>('/workspaces')
      ).pipe(
        tap(() => {
          if (this.auth.userId() !== userId ||  (this.auth.identityVersion?.() ?? 0) !== version) {
            throw new Error('Authentication context changed');
          }
        }),
        finalize(() => {
          if (this.pending?.stream === stream) this.pending = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: true })
      );
      this.pending = { userId, version, stream };
      return stream;
    });
  }

  private mutate<T>(operation: () => Observable<T>): Observable<T> {
    return defer(() => {
      this.pending = undefined;
      return operation().pipe(tap(() => { this.pending = undefined; }), finalize(() => { this.pending = undefined; }));
    });
  }

  getWorkspace(workspaceId: string) {
    return this.api.get<Workspace>(`/workspaces/${workspaceId}`);
  }

  createWorkspace(request: WorkspaceRequest) {
    return this.mutate(() => this.api.post<Workspace>('/workspaces', request));
  }

  updateWorkspace(workspaceId: string, request: WorkspaceRequest) {
    return this.mutate(() => this.api.put<Workspace>(
      `/workspaces/${workspaceId}`, request
    ));
  }

  deleteWorkspace(workspaceId: string) {
    return this.mutate(() => this.api.delete(`/workspaces/${workspaceId}`));
  }
}
