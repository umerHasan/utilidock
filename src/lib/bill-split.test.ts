import { describe, expect, it } from 'vitest';
import { calculateBillSplit } from './bill-split';

describe('bill splitting calculations', () => {
  it('allocates tax proportionally and each misc charge using its selected method', () => {
    const result = calculateBillSplit({
      receiptTotal: 56,
      people: [
        { name: 'Alex', items: [{ name: 'Soup', amount: 10 }] },
        { name: 'Sam', items: [{ name: 'Dinner', amount: 30 }] },
      ],
      discount: { type: 'fixed', value: 0 },
      tax: { type: 'percentage', value: 10 },
      charges: [
        { name: 'Delivery', amount: 8, split: 'equal' },
        { name: 'Service', amount: 4, split: 'proportional' },
      ],
    });

    expect(result.people.map(({ subtotalCents, taxCents, chargesCents, totalCents }) => ({
      subtotalCents, taxCents, chargesCents, totalCents,
    }))).toEqual([
      { subtotalCents: 1000, taxCents: 100, chargesCents: 500, totalCents: 1600 },
      { subtotalCents: 3000, taxCents: 300, chargesCents: 700, totalCents: 4000 },
    ]);
    expect(result.calculatedTotalCents).toBe(5600);
    expect(result.differenceCents).toBe(0);
    expect(result.issues).toEqual([]);
  });

  it('allocates fixed tax proportionally and reconciles the receipt total', () => {
    const result = calculateBillSplit({
      receiptTotal: 44,
      people: [
        { name: 'Alex', items: [{ name: 'Soup', amount: 10 }] },
        { name: 'Sam', items: [{ name: 'Dinner', amount: 30 }] },
      ],
      discount: { type: 'fixed', value: 0 },
      tax: { type: 'fixed', value: 4 },
      charges: [],
    });

    expect(result.people.map((person) => person.taxCents)).toEqual([100, 300]);
    expect(result.differenceCents).toBe(0);
    expect(result.issues).toEqual([]);
  });

  it('distributes leftover cents deterministically for equal splits', () => {
    const result = calculateBillSplit({
      receiptTotal: 0.05,
      people: [
        { name: 'Alex', items: [] },
        { name: 'Sam', items: [] },
      ],
      discount: { type: 'fixed', value: 0 },
      tax: { type: 'percentage', value: 0 },
      charges: [{ name: 'Delivery', amount: 0.05, split: 'equal' }],
    });

    expect(result.people.map((person) => person.chargesCents)).toEqual([3, 2]);
    expect(result.differenceCents).toBe(0);
  });

  it('reports a proportional charge that cannot be allocated without item subtotals', () => {
    const result = calculateBillSplit({
      receiptTotal: 5,
      people: [{ name: 'Alex', items: [] }],
      discount: { type: 'fixed', value: 0 },
      tax: { type: 'fixed', value: 0 },
      charges: [{ name: 'Delivery', amount: 5, split: 'proportional' }],
    });

    expect(result.people[0].chargesCents).toBe(0);
    expect(result.calculatedTotalCents).toBe(500);
    expect(result.issues).toContain('Charge Delivery cannot be allocated until item subtotals are entered.');
  });

  it('rejects invalid amounts instead of silently including them', () => {
    const result = calculateBillSplit({
      receiptTotal: 10,
      people: [{ name: 'Alex', items: [{ name: 'Invalid', amount: -2 }] }],
      discount: { type: 'fixed', value: 0 },
      tax: { type: 'percentage', value: 0 },
      charges: [],
    });

    expect(result.subtotalCents).toBe(0);
    expect(result.issues).toContain('Person 1, item 1 must be a non-negative number.');
  });

  it('allocates a percentage discount before calculating tax', () => {
    const result = calculateBillSplit({
      receiptTotal: 39.6,
      people: [
        { name: 'Alex', items: [{ name: 'Soup', amount: 10 }] },
        { name: 'Sam', items: [{ name: 'Dinner', amount: 30 }] },
      ],
      discount: { type: 'percentage', value: 10 },
      tax: { type: 'percentage', value: 10 },
      charges: [],
    });

    expect(result.people.map(({ discountCents, taxCents, totalCents }) => ({
      discountCents, taxCents, totalCents,
    }))).toEqual([
      { discountCents: 100, taxCents: 90, totalCents: 990 },
      { discountCents: 300, taxCents: 270, totalCents: 2970 },
    ]);
    expect(result.discountCents).toBe(400);
    expect(result.taxCents).toBe(360);
    expect(result.calculatedTotalCents).toBe(3960);
    expect(result.differenceCents).toBe(0);
    expect(result.issues).toEqual([]);
  });

  it('allocates a fixed discount proportionally across item subtotals', () => {
    const result = calculateBillSplit({
      receiptTotal: 35,
      people: [
        { name: 'Alex', items: [{ name: 'Soup', amount: 10 }] },
        { name: 'Sam', items: [{ name: 'Dinner', amount: 30 }] },
      ],
      discount: { type: 'fixed', value: 5 },
      tax: { type: 'percentage', value: 0 },
      charges: [],
    });

    expect(result.people.map((person) => person.discountCents)).toEqual([125, 375]);
    expect(result.discountCents).toBe(500);
    expect(result.calculatedTotalCents).toBe(3500);
    expect(result.issues).toEqual([]);
  });

  it('rejects a fixed discount greater than the item subtotal', () => {
    const result = calculateBillSplit({
      receiptTotal: 10,
      people: [{ name: 'Alex', items: [{ name: 'Lunch', amount: 10 }] }],
      discount: { type: 'fixed', value: 12 },
      tax: { type: 'percentage', value: 0 },
      charges: [],
    });

    expect(result.discountCents).toBe(0);
    expect(result.people[0].discountCents).toBe(0);
    expect(result.calculatedTotalCents).toBe(1000);
    expect(result.issues).toContain('Discount amount cannot exceed the item subtotal.');
  });

  it('reports percentage discounts outside the 0 to 100 range', () => {
    const result = calculateBillSplit({
      receiptTotal: 10,
      people: [{ name: 'Alex', items: [{ name: 'Lunch', amount: 10 }] }],
      discount: { type: 'percentage', value: 110 },
      tax: { type: 'percentage', value: 0 },
      charges: [],
    });

    expect(result.discountCents).toBe(0);
    expect(result.issues).toContain('Discount percentage must be between 0 and 100.');
  });
});
