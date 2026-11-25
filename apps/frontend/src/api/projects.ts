import { Project } from '@forma/shared';
import { throwApiError } from './errors';

const API_URL = 'http://localhost:3001';

export const projectsApi = {
  async createProject(name: string): Promise<Project> {
    const response = await fetch(`${API_URL}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) await throwApiError(response, 'Failed to create project');
    return response.json();
  },

  async getProjects(): Promise<Project[]> {
    const response = await fetch(`${API_URL}/projects`);
    if (!response.ok) await throwApiError(response, 'Failed to fetch projects');
    return response.json();
  },

  async getProject(id: string): Promise<Project> {
    const response = await fetch(`${API_URL}/projects/${id}`);
    if (!response.ok) await throwApiError(response, 'Failed to fetch project');
    return response.json();
  },

  async updateProject(id: string, name: string): Promise<Project> {
    const response = await fetch(`${API_URL}/projects/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) await throwApiError(response, 'Failed to update project');
    return response.json();
  },

  async deleteProject(id: string): Promise<void> {
    const response = await fetch(`${API_URL}/projects/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) await throwApiError(response, 'Failed to delete project');
  },

  async publishProject(id: string): Promise<Project> {
    return this.postProjectAction(id, 'publish');
  },

  async unpublishProject(id: string): Promise<Project> {
    return this.postProjectAction(id, 'unpublish');
  },

  async closeProject(id: string): Promise<Project> {
    return this.postProjectAction(id, 'close');
  },

  async postProjectAction(id: string, action: 'publish' | 'unpublish' | 'close'): Promise<Project> {
    const response = await fetch(`${API_URL}/projects/${id}/${action}`, { method: 'POST' });
    if (!response.ok) await throwApiError(response, `Failed to ${action} project`);
    return response.json();
  },
};
