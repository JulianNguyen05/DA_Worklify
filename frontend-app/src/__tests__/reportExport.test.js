import { describe, expect, it } from 'vitest';
import { toCsv } from '@/pages/admin/ReportExportPage/reportExport';

describe('toCsv', () => {
  it('quotes cells with commas, quotes and newlines', () => {
    expect(toCsv(['Tên', 'Ghi chú'], [['Nguyễn Văn A', 'a, "b"\nc']]))
      .toBe('Tên,Ghi chú\r\nNguyễn Văn A,"a, ""b""\nc"');
  });

  it('neutralises values Excel would run as formulas', () => {
    expect(toCsv(['x'], [['=HYPERLINK("http://evil")'], ['+1'], ['-2'], ['@SUM(A1)'], [3]]))
      .toBe('x\r\n"\'=HYPERLINK(""http://evil"")"\r\n\'+1\r\n\'-2\r\n\'@SUM(A1)\r\n3');
  });

  it('writes empty cells for null and undefined', () => {
    expect(toCsv(['a', 'b'], [[null, undefined]])).toBe('a,b\r\n,');
  });
});
