import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { BoardColumn, BoardColumnRequest } from '../models';

@Injectable({ providedIn: 'root' })
export class BoardColumnService {
  private readonly api = inject(ApiService);

  getColumns(projectId: string) {
    return this.api.get<BoardColumn[]>(
      `/projects/${projectId}/columns`
    );
  }

  getColumn(columnId: string) {
    return this.api.get<BoardColumn>(`/columns/${columnId}`);
  }

  createColumn(request: BoardColumnRequest) {
    return this.api.post<BoardColumn>('/columns', request);
  }

  updateColumn(columnId: string, request: BoardColumnRequest) {
    return this.api.put<BoardColumn>(
      `/columns/${columnId}`, request
    );
  }

  deleteColumn(projectId: string, columnId: string) {
    return this.api.delete(
      `/projects/${projectId}/columns/${columnId}`
    );
  }
}
