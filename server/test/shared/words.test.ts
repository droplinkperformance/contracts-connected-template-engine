import { describe, expect, it } from 'vitest';
import { amountInWords, percentWording } from '../../src/shared/domain/words.ts';

describe('computed forms (BR-20)', () => {
  it.each([
    ['638000.00', 'Six Hundred Thirty-Eight Thousand and 00/100 Dollars'], // A7
    ['412750', 'Four Hundred Twelve Thousand Seven Hundred Fifty and 00/100 Dollars'],
    ['956200', 'Nine Hundred Fifty-Six Thousand Two Hundred and 00/100 Dollars'],
    ['1284500', 'One Million Two Hundred Eighty-Four Thousand Five Hundred and 00/100 Dollars'],
    ['1000.5', 'One Thousand and 50/100 Dollars'],
    ['19.99', 'Nineteen and 99/100 Dollars'],
  ])('amount %s reads "%s"', (amount, words) => {
    expect(amountInWords(amount)).toBe(words);
  });

  it.each([
    [10, 'ten percent (10%)'],
    [5, 'five percent (5%)'],
    [100, 'one hundred percent (100%)'],
    [21, 'twenty-one percent (21%)'],
  ])('retainage %i reads "%s"', (n, words) => {
    expect(percentWording(n)).toBe(words);
  });
});
