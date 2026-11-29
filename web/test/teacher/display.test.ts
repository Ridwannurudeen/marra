import { describe, expect, it } from 'vitest';
import { emptyFields } from '../../../engine/ts/src/index';
import { privateReadingRows } from '../../src/desk';

describe('private teacher display', () => {
  it('formats every money field from minor units and uses human labels', () => {
    const fields = { ...emptyFields('debit'), amount: '4000', balance: '12000',
      availableBalance: '11950', fee: '50', currency: 'NGN', counterparty: 'Kora' };
    expect(privateReadingRows(fields)).toEqual([
      { label: 'Amount', value: '₦40' },
      { label: 'Direction', value: 'Money left your account.' }, { label: 'Other party', value: 'Kora' },
      { label: 'Balance', value: '₦120' }, { label: 'Fee', value: '₦0.50' },
      { label: 'Available balance', value: '₦119.50' },
    ]);
  });
  it('labels private text fields without changing them and handles currencies without minor digits', () => {
    const fields = { ...emptyFields('none'), amount: '40', currency: 'XOF', holderName: 'Kora', other: ['one', 'two'] };
    const rows = privateReadingRows(fields);
    expect(rows).toContainEqual({ label: 'Amount', value: 'F\u202fCFA\u00a040' });
    expect(rows).toContainEqual({ label: 'Account holder', value: 'Kora' });
    expect(rows).toContainEqual({ label: 'Other details', value: 'one, two' });
  });
});
