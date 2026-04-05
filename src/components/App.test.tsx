import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

// ─── Mock bridge (hoisted before imports) ─────────────────────

const mockBridge = vi.hoisted(() => ({
  openFileDialog: vi.fn(),
  loadFile: vi.fn(),
  listTraces: vi.fn(),
  getTraceTree: vi.fn(),
  getSpanDetail: vi.fn(),
  deleteTrace: vi.fn(),
  clearTraces: vi.fn(),
  listDomainKeys: vi.fn(),
  addDomainKey: vi.fn(),
  removeDomainKey: vi.fn(),
  reExtractDomainKeys: vi.fn(),
  listCollections: vi.fn(),
  createCollection: vi.fn(),
  renameCollection: vi.fn(),
  deleteCollection: vi.fn(),
  addTracesToCollection: vi.fn(),
  removeTraceFromCollection: vi.fn(),
}));

vi.mock('../bridge', () => ({
  bridge: mockBridge,
}));

import { App } from './App';

// ─── Fixtures ─────────────────────────────────────────────────

const mockTraces = [
  {
    trace_id: 'trace-001',
    root_class: 'com.example.OrderService',
    root_method: 'createOrder',
    thread_name: 'http-exec-1',
    status: 'OK',
    span_count: 8,
    duration_nanos: 245_000_000,
    tags: null,
  },
  {
    trace_id: 'trace-002',
    root_class: 'com.example.PaymentService',
    root_method: 'processPayment',
    thread_name: 'http-exec-2',
    status: 'ERROR',
    span_count: 4,
    duration_nanos: 1_890_000_000,
    tags: null,
  },
  {
    trace_id: 'trace-003',
    root_class: 'com.example.SearchService',
    root_method: 'executeSearch',
    thread_name: 'http-exec-3',
    status: 'OK',
    span_count: 2,
    duration_nanos: 34_000_000,
    tags: null,
  },
];

const mockTree002 = {
  trace_id: 'trace-002',
  status: 'ERROR',
  duration_nanos: 1_890_000_000,
  root: {
    span_id: 'span-010',
    class_name: 'com.example.PaymentService',
    method_name: 'processPayment',
    status: 'ERROR',
    duration_nanos: 1_890_000_000,
    children: [
      {
        span_id: 'span-011',
        class_name: 'com.example.FraudDetector',
        method_name: 'checkFraud',
        status: 'OK',
        duration_nanos: 340_000_000,
        children: [],
      },
    ],
  },
};

const mockTree001 = {
  trace_id: 'trace-001',
  status: 'OK',
  duration_nanos: 245_000_000,
  root: {
    span_id: 'span-001',
    class_name: 'com.example.OrderService',
    method_name: 'createOrder',
    status: 'OK',
    duration_nanos: 245_000_000,
    children: [],
  },
};

const mockSpanDetail = {
  trace_id: 'trace-002',
  span_id: 'span-010',
  parent_span_id: null,
  class_name: 'com.example.PaymentService',
  method_name: 'processPayment',
  param_types: ['String'],
  param_names: ['orderId'],
  args: ['ORD-123'],
  return_value: null,
  status: 'ERROR',
  exception_type: 'PaymentException',
  exception_message: 'Insufficient funds',
  exception_stack: 'at PaymentService.processPayment(PaymentService.java:42)',
  depth: 0,
  thread_name: 'http-exec-2',
  entered_at: 1000000,
  exited_at: 2000000,
  duration_nanos: 1_890_000_000,
  truncated: false,
  raw_enter: null,
  raw_exit: null,
  parent: null,
  children_summary: [
    { span_id: 'span-011', class_name: 'com.example.FraudDetector', method_name: 'checkFraud', status: 'OK', duration_nanos: 340_000_000 },
  ],
};

const mockCollectionResponse = {
  collection_id: 'col-test-1',
  name: 'app.log',
  file_name: 'app.log',
  trace_ids: ['trace-001', 'trace-002', 'trace-003'],
  span_count: 14,
  skipped_count: 0,
};

// ─── Helpers ──────────────────────────────────────────────────

function setupLoadedState() {
  mockBridge.openFileDialog.mockResolvedValue('/path/to/app.log');
  mockBridge.loadFile.mockResolvedValue({
    trace_count: 3,
    span_count: 14,
    trace_ids: ['trace-001', 'trace-002', 'trace-003'],
    skipped_count: 0,
  });
  mockBridge.createCollection.mockResolvedValue(mockCollectionResponse);
  // First call is reconciliation (returns empty), subsequent calls return loaded traces
  mockBridge.listTraces
    .mockResolvedValueOnce([])
    .mockResolvedValue(mockTraces);
  mockBridge.getTraceTree.mockImplementation((traceId: string) => {
    if (traceId === 'trace-002') return Promise.resolve(mockTree002);
    if (traceId === 'trace-001') return Promise.resolve(mockTree001);
    return Promise.reject(new Error('Unknown trace'));
  });
  mockBridge.getSpanDetail.mockResolvedValue(mockSpanDetail);
}

function makeSimpleTrace(id: string, duration: number) {
  return {
    trace_id: id,
    root_class: 'com.example.Service',
    root_method: 'doWork',
    thread_name: 'exec-1',
    status: 'OK',
    span_count: 5,
    duration_nanos: duration,
    tags: null,
  };
}

// ─── Tests ────────────────────────────────────────────────────

describe('App integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: reconciliation finds empty DB
    mockBridge.listCollections.mockResolvedValue([]);
    mockBridge.listTraces.mockResolvedValue([]);
    mockBridge.listDomainKeys.mockResolvedValue([]);
  });

  it('shows empty state before loading a file', () => {
    render(<App />);
    expect(screen.getByText('Select a trace to view its call tree')).toBeInTheDocument();
    expect(screen.getByText('Open log file')).toBeInTheDocument();
  });

  it('loads file and auto-selects trace with longest duration', async () => {
    setupLoadedState();
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    // trace-002 has longest duration (1.89s), should be auto-selected
    await waitFor(() => {
      expect(mockBridge.getTraceTree).toHaveBeenCalledWith('trace-002');
    });

    // Waterfall header close button appears (proves waterfall rendered)
    await waitFor(() => {
      expect(screen.getByTitle('Close trace')).toBeInTheDocument();
    });

    // Empty state should be gone
    expect(screen.queryByText('Select a trace to view its call tree')).not.toBeInTheDocument();
  });

  it('creates collection via bridge when loading a file', async () => {
    setupLoadedState();
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    await waitFor(() => {
      expect(mockBridge.createCollection).toHaveBeenCalledWith({
        name: 'app.log',
        file_name: 'app.log',
        trace_ids: ['trace-001', 'trace-002', 'trace-003'],
        span_count: 14,
        skipped_count: 0,
      });
    });
  });

  it('shows all traces in the sidebar after loading', async () => {
    setupLoadedState();
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    // Sidebar should contain metadata lines for all traces
    await waitFor(() => {
      // Each SidebarTraceRow has a metadata line like "OK · 8 spans · 245.0ms"
      expect(screen.getByText(/OK · 8 spans/)).toBeInTheDocument();
      expect(screen.getByText(/ERROR · 4 spans/)).toBeInTheDocument();
      expect(screen.getByText(/OK · 2 spans/)).toBeInTheDocument();
    });
  });

  it('clicking a different trace in sidebar fetches its tree', async () => {
    setupLoadedState();
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    // Wait for auto-select to complete (trace-002)
    await waitFor(() => {
      expect(mockBridge.getTraceTree).toHaveBeenCalledWith('trace-002');
    });

    // Click OrderService trace metadata line in the sidebar
    await userEvent.click(screen.getByText(/OK · 8 spans/));

    await waitFor(() => {
      expect(mockBridge.getTraceTree).toHaveBeenCalledWith('trace-001');
    });
  });

  it('shows error with retry button when tree fetch fails', async () => {
    mockBridge.openFileDialog.mockResolvedValue('/path/to/app.log');
    mockBridge.loadFile.mockResolvedValue({
      trace_count: 1,
      span_count: 5,
      trace_ids: ['trace-fail'],
      skipped_count: 0,
    });
    mockBridge.createCollection.mockResolvedValue({
      collection_id: 'col-test-fail',
      name: 'app.log',
      file_name: 'app.log',
      trace_ids: ['trace-fail'],
      span_count: 5,
      skipped_count: 0,
    });
    mockBridge.listTraces
      .mockResolvedValueOnce([])
      .mockResolvedValue([makeSimpleTrace('trace-fail', 100_000_000)]);
    mockBridge.getTraceTree.mockRejectedValue(new Error('Server error: 500'));

    render(<App />);
    await userEvent.click(screen.getByText('Open log file'));

    await waitFor(() => {
      expect(screen.getByText('Server error: 500')).toBeInTheDocument();
      expect(screen.getByText('Retry')).toBeInTheDocument();
    });
  });

  it('retry button re-fetches the trace tree', async () => {
    mockBridge.openFileDialog.mockResolvedValue('/path/to/app.log');
    mockBridge.loadFile.mockResolvedValue({
      trace_count: 1,
      span_count: 5,
      trace_ids: ['trace-retry'],
      skipped_count: 0,
    });
    mockBridge.createCollection.mockResolvedValue({
      collection_id: 'col-test-retry',
      name: 'app.log',
      file_name: 'app.log',
      trace_ids: ['trace-retry'],
      span_count: 5,
      skipped_count: 0,
    });
    mockBridge.listTraces
      .mockResolvedValueOnce([])
      .mockResolvedValue([makeSimpleTrace('trace-retry', 100_000_000)]);

    let resolveRetry!: (value: any) => void;
    mockBridge.getTraceTree
      .mockRejectedValueOnce(new Error('Server error: 500'))
      .mockImplementationOnce(() => new Promise((r) => { resolveRetry = r; }));

    render(<App />);
    await userEvent.click(screen.getByText('Open log file'));

    // Wait for error state
    await waitFor(() => {
      expect(screen.getByText('Server error: 500')).toBeInTheDocument();
    });

    // Click retry
    await userEvent.click(screen.getByText('Retry'));

    // Should show loading
    await waitFor(() => {
      expect(screen.getByText('Loading trace...')).toBeInTheDocument();
    });

    // Resolve the second call
    await act(async () => {
      resolveRetry({
        trace_id: 'trace-retry',
        status: 'OK',
        duration_nanos: 100_000_000,
        root: {
          span_id: 'span-retry',
          class_name: 'com.example.RetryService',
          method_name: 'doWork',
          status: 'OK',
          duration_nanos: 100_000_000,
          children: [],
        },
      });
    });

    await waitFor(() => {
      expect(mockBridge.getTraceTree).toHaveBeenCalledTimes(2);
    });
  });

  it('close button on waterfall header deselects trace', async () => {
    setupLoadedState();
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    await waitFor(() => {
      expect(screen.getByTitle('Close trace')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByTitle('Close trace'));

    await waitFor(() => {
      expect(screen.getByText('Select a trace to view its call tree')).toBeInTheDocument();
    });
  });

  it('clear all traces resets everything', async () => {
    setupLoadedState();
    mockBridge.clearTraces.mockResolvedValue(undefined);
    render(<App />);

    await userEvent.click(screen.getByText('Open log file'));

    await waitFor(() => {
      expect(screen.getByText('Clear all traces')).toBeInTheDocument();
    });

    await userEvent.click(screen.getByText('Clear all traces'));

    await waitFor(() => {
      expect(screen.getByText('Select a trace to view its call tree')).toBeInTheDocument();
    });
  });

  it('shows loading indicator while fetching trace tree', async () => {
    mockBridge.openFileDialog.mockResolvedValue('/path/to/app.log');
    mockBridge.loadFile.mockResolvedValue({
      trace_count: 1,
      span_count: 5,
      trace_ids: ['trace-slow'],
      skipped_count: 0,
    });
    mockBridge.createCollection.mockResolvedValue({
      collection_id: 'col-test-slow',
      name: 'app.log',
      file_name: 'app.log',
      trace_ids: ['trace-slow'],
      span_count: 5,
      skipped_count: 0,
    });
    mockBridge.listTraces
      .mockResolvedValueOnce([])
      .mockResolvedValue([makeSimpleTrace('trace-slow', 100_000_000)]);
    // Never resolve — simulates slow fetch
    mockBridge.getTraceTree.mockReturnValue(new Promise(() => {}));

    render(<App />);
    await userEvent.click(screen.getByText('Open log file'));

    await waitFor(() => {
      expect(screen.getByText('Loading trace...')).toBeInTheDocument();
    });
  });

  it('reconciles persisted collections on startup', async () => {
    const persistedCollections = [
      {
        collection_id: 'col-1',
        name: 'old-log.log',
        file_name: 'old-log.log',
        trace_ids: ['trace-a', 'trace-b'],
        span_count: 10,
        skipped_count: 0,
      },
    ];
    const dbTraces = [
      makeSimpleTrace('trace-a', 50_000_000),
      makeSimpleTrace('trace-b', 80_000_000),
    ];

    mockBridge.listCollections.mockResolvedValue(persistedCollections);
    mockBridge.listTraces.mockResolvedValue(dbTraces);
    mockBridge.getTraceTree.mockResolvedValue({
      trace_id: 'trace-b',
      status: 'OK',
      duration_nanos: 80_000_000,
      root: {
        span_id: 'span-b',
        class_name: 'com.example.Service',
        method_name: 'doWork',
        status: 'OK',
        duration_nanos: 80_000_000,
        children: [],
      },
    });

    render(<App />);

    // Should auto-select the longest-duration trace (trace-b = 80ms)
    await waitFor(() => {
      expect(mockBridge.getTraceTree).toHaveBeenCalledWith('trace-b');
    });

    // Both reconciliation calls should have been made
    expect(mockBridge.listCollections).toHaveBeenCalled();
    expect(mockBridge.listTraces).toHaveBeenCalled();
  });
});
