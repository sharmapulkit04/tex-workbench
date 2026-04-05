import { Bridge } from './types';
import {
  LoadResponse,
  TraceSummary,
  TraceTree,
  SpanDetailResponse,
  DomainKeyRequest,
  DomainKeyResponse,
  ReExtractResponse,
  CollectionResponse,
  CreateCollectionRequest,
  DeleteCollectionResponse,
  RemoveTraceFromCollectionResponse,
} from '../types';

class ElectronBridge implements Bridge {
  private baseUrl: string | null = null;

  private async getBaseUrl(): Promise<string> {
    if (!this.baseUrl) {
      const port = await (window as any).electronAPI.getApiPort();
      if (!port) {
        // Server didn't start — check for startup error
        const error = await (window as any).electronAPI.getStartupError?.();
        throw new Error(
          error || 'Backend server is not running. The application may not have started correctly.'
        );
      }
      this.baseUrl = `http://127.0.0.1:${port}`;
    }
    return this.baseUrl;
  }

  async openFileDialog(): Promise<string | null> {
    return (window as any).electronAPI.openFileDialog();
  }

  async loadFile(filePath: string): Promise<LoadResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/load`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ file_path: filePath }),
    });
    if (!res.ok) throw new Error(`Load failed: ${res.status}`);
    return res.json();
  }

  async listTraces(tags?: string[]): Promise<TraceSummary[]> {
    const base = await this.getBaseUrl();
    const url = new URL(`${base}/traces`);
    if (tags && tags.length > 0) {
      for (const tag of tags) {
        url.searchParams.append('tag', tag);
      }
    }
    return (await fetch(url.toString())).json();
  }

  async getTraceTree(traceId: string): Promise<TraceTree> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/${traceId}/tree`);
    if (!res.ok) throw new Error(`Trace not found: ${res.status}`);
    return res.json();
  }

  async getSpanDetail(traceId: string, spanId: string): Promise<SpanDetailResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/${traceId}/spans/${spanId}`);
    if (!res.ok) throw new Error(`Span not found: ${res.status}`);
    return res.json();
  }

  async deleteTrace(traceId: string): Promise<void> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/traces/${encodeURIComponent(traceId)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404) throw new Error(`Delete trace failed: ${res.status}`);
  }

  async clearTraces(): Promise<void> {
    const base = await this.getBaseUrl();
    await fetch(`${base}/traces`, { method: 'DELETE' });
  }

  async listDomainKeys(): Promise<DomainKeyResponse[]> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/config/domain-keys`);
    if (!res.ok) throw new Error(`Failed to list domain keys: ${res.status}`);
    return res.json();
  }

  async addDomainKey(request: DomainKeyRequest): Promise<DomainKeyResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/config/domain-keys`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!res.ok) throw new Error(`Failed to add domain key: ${res.status}`);
    return res.json();
  }

  async removeDomainKey(keyName: string): Promise<void> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/config/domain-keys/${encodeURIComponent(keyName)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Failed to remove domain key: ${res.status}`);
  }

  async reExtractDomainKeys(): Promise<ReExtractResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/config/domain-keys/re-extract`, {
      method: 'POST',
    });
    if (!res.ok) throw new Error(`Failed to re-extract domain keys: ${res.status}`);
    return res.json();
  }

  async listCollections(): Promise<CollectionResponse[]> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/collections`);
    if (!res.ok) throw new Error(`Failed to list collections: ${res.status}`);
    return res.json();
  }

  async createCollection(request: CreateCollectionRequest): Promise<CollectionResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/collections`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!res.ok) throw new Error(`Failed to create collection: ${res.status}`);
    return res.json();
  }

  async renameCollection(collectionId: string, name: string): Promise<CollectionResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/collections/${encodeURIComponent(collectionId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) throw new Error(`Failed to rename collection: ${res.status}`);
    return res.json();
  }

  async deleteCollection(collectionId: string): Promise<DeleteCollectionResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(`${base}/collections/${encodeURIComponent(collectionId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`Failed to delete collection: ${res.status}`);
    return res.json();
  }

  async addTracesToCollection(collectionId: string, traceIds: string[]): Promise<void> {
    const base = await this.getBaseUrl();
    const res = await fetch(
      `${base}/collections/${encodeURIComponent(collectionId)}/traces`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trace_ids: traceIds }),
      }
    );
    if (!res.ok) throw new Error(`Failed to add traces to collection: ${res.status}`);
  }

  async removeTraceFromCollection(
    collectionId: string,
    traceId: string
  ): Promise<RemoveTraceFromCollectionResponse> {
    const base = await this.getBaseUrl();
    const res = await fetch(
      `${base}/collections/${encodeURIComponent(collectionId)}/traces/${encodeURIComponent(traceId)}`,
      { method: 'DELETE' }
    );
    if (!res.ok) throw new Error(`Failed to remove trace from collection: ${res.status}`);
    return res.json();
  }
}

export const electronBridge = new ElectronBridge();
