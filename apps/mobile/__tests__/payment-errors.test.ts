/**
 * What a buyer is shown when a payment call fails.
 *
 * The rule is a division of labour, not a list of strings: a message that
 * describes something the buyer did or can fix reaches them intact, and
 * anything describing the plumbing underneath is replaced.
 *
 * The cases below are all real. The millisecond ones come from the HTTP client
 * inside Postgres, which reports a curl timeout verbatim, and they are what a
 * seller standing in a market actually saw in red on the payment sheet.
 */

import { describePaymentError } from '@/api/payments';

const UNREACHABLE =
  'M-Pesa could not be reached just now. Try again, or record the payment if it was settled another way.';

describe('describePaymentError', () => {
  describe('hides faults the buyer can do nothing about', () => {
    const plumbing = [
      'Operation timed out after 30000 milliseconds with 0 bytes received',
      'Timeout was reached: Connection timed out after 5000 milliseconds',
      'Failed sending HTTP request',
      'Network request failed',
      'fetch failed',
      'connect ETIMEDOUT 196.201.214.200:443',
      'read ECONNRESET',
      'SSL certificate problem: unable to get local issuer certificate',
      '502 Bad Gateway',
      'upstream connect error or disconnect/reset before headers',
      'JSON parse error: unexpected token < in JSON at position 0',
    ];

    it.each(plumbing)('replaces %s', (message) => {
      expect(describePaymentError(new Error(message))).toBe(UNREACHABLE);
    });

    it('says nothing technical itself', () => {
      expect(UNREACHABLE).not.toMatch(/millisecond|socket|HTTP|timeout/i);
    });
  });

  describe('passes through what the buyer needs to read', () => {
    const rules = [
      'Only the buyer can pay for this animal',
      'This animal has already been sold',
      'There was not enough money in the M-Pesa account.',
      'The prompt was cancelled on the phone.',
      'Payments are not configured yet. Ask an administrator.',
    ];

    it.each(rules)('keeps %s', (message) => {
      expect(describePaymentError(new Error(message))).toBe(message);
    });
  });

  describe('never leaves the sheet blank', () => {
    it('handles an error with no message', () => {
      expect(describePaymentError(new Error(''))).toBe(UNREACHABLE);
    });

    it('handles something thrown that was never an Error', () => {
      expect(describePaymentError(undefined)).toBe(UNREACHABLE);
      expect(describePaymentError(null)).toBe(UNREACHABLE);
    });

    it('handles a thrown string, which is a message like any other', () => {
      expect(describePaymentError('This animal has already been sold')).toBe(
        'This animal has already been sold',
      );
    });
  });
});
