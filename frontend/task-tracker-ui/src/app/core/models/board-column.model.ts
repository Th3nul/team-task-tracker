export interface BoardColumn {
  id: string;
  projectId: string;
  name: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface BoardColumnRequest {
  projectId: string;
  name: string;
  position: number;
}
