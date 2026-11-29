import { describe, expect, it } from 'vitest';
import { displayMoney, displayMoneyParts } from '../../src/reader/money';

describe('localized display money, separate from speech', () => {
  it('uses currency signs, groups whole amounts and drops zero minor units', () => {
    expect(displayMoney('840000', 'NGN')).toBe('₦8,400');
    expect(displayMoney('125000000', 'INR', 'hi')).toBe('₹12,50,000');
    expect(displayMoney('840000', 'KES', 'sw')).toContain('Ksh');
    expect(displayMoney('840000', 'TZS', 'sw')).toContain('TSh');
    expect(displayMoney('1250000', 'XOF', 'fr')).toMatch(/1\s250\s000\sF\sCFA/);
  });
  it('preserves exact decimals even above the safe integer limit', () => {
    expect(displayMoney('900719925474099312', 'NGN')).toBe('₦9,007,199,254,740,993.12');
    expect(displayMoney('-1', 'NGN')).toBe('-₦0.01');
    expect(displayMoneyParts('840050', 'NGN').find(part => part.type === 'fraction')?.value).toBe('50');
  });
  it('does not accept malformed minor units or an unsupported currency', () => {
    for (const value of ['1e3', '1.2', '001', '']) expect(() => displayMoney(value, 'NGN')).toThrow();
    expect(() => displayMoney('10', 'XXX')).toThrow();
  });
});
