// Computed forms (BR-20): never typed, always derived from one entry.
const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES: ReadonlyArray<readonly [number, string]> = [
  [1_000_000_000, 'billion'],
  [1_000_000, 'million'],
  [1_000, 'thousand'],
];

function belowThousand(value: number): string[] {
  const words: string[] = [];
  let n = value;
  if (n >= 100) {
    words.push(ONES[Math.floor(n / 100)]!, 'hundred');
    n = n % 100;
  }
  if (n >= 20) words.push(TENS[Math.floor(n / 10)]! + (n % 10 ? `-${ONES[n % 10]}` : ''));
  else if (n > 0) words.push(ONES[n]!);
  return words;
}

/** Whole number in lower-case English words, e.g. 1284500 -> "one million two hundred eighty-four thousand five hundred". */
export function integerWords(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError('integerWords expects a non-negative safe integer');
  if (n === 0) return 'zero';
  const words: string[] = [];
  let remaining = n;
  for (const [size, name] of SCALES) {
    if (remaining >= size) {
      words.push(...belowThousand(Math.floor(remaining / size)), name);
      remaining = remaining % size;
    }
  }
  words.push(...belowThousand(remaining));
  return words.join(' ');
}

const titleCase = (s: string) =>
  s.replace(/(^|[\s-])([a-z])/g, (_, sep: string, c: string) => sep + c.toUpperCase());

/** "638000.00" -> "Six Hundred Thirty-Eight Thousand and 00/100 Dollars" (A7). */
export function amountInWords(amount: string): string {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!m) throw new RangeError('amountInWords expects a plain decimal amount');
  const cents = (m[2] ?? '').padEnd(2, '0');
  return `${titleCase(integerWords(Number(m[1])))} and ${cents}/100 Dollars`;
}

/** 10 -> "ten percent (10%)". */
export const percentWording = (n: number): string => `${integerWords(n)} percent (${n}%)`;

/** "638000.00" -> "$638,000.00". */
export function amountFigures(amount: string): string {
  const [whole = '0', cents = ''] = amount.trim().split('.');
  return `$${Number(whole).toLocaleString('en-US')}.${cents.padEnd(2, '0')}`;
}
