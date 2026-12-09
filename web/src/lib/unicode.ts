/**
 * Unicode code-point slicing & UTF-16 / UTF-8 offset drift diagnostics matching demo/receipts.py.
 */

import { sha256Text, utf8ByteLength } from './sha256';

export function normalizeLf(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

export function toCodePoints(text: string): string[] {
  return Array.from(text);
}

export function codePointSlice(text: string, start: number, end: number): string {
  return Array.from(text).slice(start, end).join('');
}

export interface OffsetCoordinateReport {
  codePointStart: number;
  codePointEnd: number;
  utf16Start: number;
  utf16End: number;
  utf8Start: number;
  utf8End: number;
  utf16Delta: number;
  utf8Delta: number;
  exactSliceMatch: boolean;
  sha256Match: boolean;
  computedSha256: string;
}

export function verifySpanCoordinates(
  text: string,
  startCp: number,
  endCp: number,
  quotedText: string,
  expectedSha256: string | null,
): OffsetCoordinateReport {
  const cps = toCodePoints(text);
  const prefix = cps.slice(0, startCp).join('');
  const span = cps.slice(startCp, endCp).join('');
  const utf16Start = prefix.length;
  const utf16End = utf16Start + span.length;
  const utf8Start = utf8ByteLength(prefix);
  const utf8End = utf8Start + utf8ByteLength(span);
  const computedSha256 = sha256Text(text);

  return {
    codePointStart: startCp,
    codePointEnd: endCp,
    utf16Start,
    utf16End,
    utf8Start,
    utf8End,
    utf16Delta: utf16Start - startCp,
    utf8Delta: utf8Start - startCp,
    exactSliceMatch: span === quotedText,
    sha256Match: expectedSha256 !== null && computedSha256 === expectedSha256,
    computedSha256,
  };
}
