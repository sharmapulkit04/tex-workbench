import { Bridge } from './types';
import { mockBridge } from './bridge.mock';
import { electronBridge } from './bridge.electron';

export const bridge: Bridge =
  typeof window !== 'undefined' && (window as any).electronAPI
    ? electronBridge
    : mockBridge;

export type { Bridge } from './types';
