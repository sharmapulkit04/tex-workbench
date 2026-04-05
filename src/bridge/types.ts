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

export interface Bridge {
  openFileDialog(): Promise<string | null>;
  loadFile(filePath: string): Promise<LoadResponse>;
  listTraces(tags?: string[]): Promise<TraceSummary[]>;
  getTraceTree(traceId: string): Promise<TraceTree>;
  getSpanDetail(traceId: string, spanId: string): Promise<SpanDetailResponse>;
  deleteTrace(traceId: string): Promise<void>;
  clearTraces(): Promise<void>;

  // Domain key configuration
  listDomainKeys(): Promise<DomainKeyResponse[]>;
  addDomainKey(request: DomainKeyRequest): Promise<DomainKeyResponse>;
  removeDomainKey(keyName: string): Promise<void>;
  reExtractDomainKeys(): Promise<ReExtractResponse>;

  // Collections
  listCollections(): Promise<CollectionResponse[]>;
  createCollection(request: CreateCollectionRequest): Promise<CollectionResponse>;
  renameCollection(collectionId: string, name: string): Promise<CollectionResponse>;
  deleteCollection(collectionId: string): Promise<DeleteCollectionResponse>;
  addTracesToCollection(collectionId: string, traceIds: string[]): Promise<void>;
  removeTraceFromCollection(collectionId: string, traceId: string): Promise<RemoveTraceFromCollectionResponse>;
}
