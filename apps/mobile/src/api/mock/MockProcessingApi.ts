/**
 * `ProcessingApi` without a server.
 *
 * Reads return nothing and writes refuse, for the same reason as
 * `MockTradingApi`: an abattoir record that exists only on one phone is worse
 * than no record, because it looks like one.
 */

import { ApiError, ApiErrorCode } from '@bura/core';
import type {
  MeatBatchRow,
  ProcessingApi,
  ProcessingRow,
} from '../processing';

function forbid(message: string): never {
  throw new ApiError(ApiErrorCode.FORBIDDEN, message);
}

export class MockProcessingApi implements ProcessingApi {
  async records(): Promise<readonly ProcessingRow[]> {
    return [];
  }

  async awaitingInspection(): Promise<readonly ProcessingRow[]> {
    return [];
  }

  async batches(): Promise<readonly MeatBatchRow[]> {
    return [];
  }

  async receive(): Promise<ProcessingRow> {
    forbid('Receiving an animal needs the live service.');
  }

  async inspect(): Promise<ProcessingRow> {
    forbid('Recording an inspection needs the live service.');
  }

  async slaughter(): Promise<ProcessingRow> {
    forbid('Recording a slaughter needs the live service.');
  }

  async createBatch(): Promise<MeatBatchRow> {
    forbid('Creating a batch needs the live service.');
  }

  async dispatch(): Promise<MeatBatchRow> {
    forbid('Dispatching a batch needs the live service.');
  }
}
