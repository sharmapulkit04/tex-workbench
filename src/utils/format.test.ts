import { describe, it, expect } from 'vitest';
import { formatDuration, shortClassName, shortTraceId, formatSignature } from './format';

describe('formatDuration', () => {
  it('returns — for null', () => {
    expect(formatDuration(null)).toBe('—');
  });
  it('formats nanoseconds', () => {
    expect(formatDuration(500)).toBe('500ns');
  });
  it('formats microseconds', () => {
    expect(formatDuration(45_000)).toBe('45.0µs');
  });
  it('formats milliseconds', () => {
    expect(formatDuration(245_000_000)).toBe('245.0ms');
  });
  it('formats seconds', () => {
    expect(formatDuration(1_890_000_000)).toBe('1.89s');
  });
  it('handles 0', () => {
    expect(formatDuration(0)).toBe('0ns');
  });
});

describe('shortClassName', () => {
  it('extracts last segment', () => {
    expect(shortClassName('com.example.order.OrderService')).toBe('OrderService');
  });
  it('handles simple name', () => {
    expect(shortClassName('OrderService')).toBe('OrderService');
  });
  it('handles empty string', () => {
    expect(shortClassName('')).toBe('');
  });
});

describe('shortTraceId', () => {
  it('returns first 8 chars', () => {
    expect(shortTraceId('trace-001-abcdef12')).toBe('trace-00');
  });
  it('handles short string', () => {
    expect(shortTraceId('abc')).toBe('abc');
  });
});

describe('formatSignature', () => {
  it('formats with params', () => {
    expect(
      formatSignature('com.example.OrderService', 'createOrder', ['com.example.OrderRequest', 'java.lang.String'])
    ).toBe('OrderService.createOrder(OrderRequest, String)');
  });
  it('formats without params', () => {
    expect(formatSignature('com.example.OrderService', 'createOrder')).toBe('OrderService.createOrder()');
  });
});
