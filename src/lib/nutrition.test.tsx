import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { NutritionLearningModule } from '@/components/NutritionLearningModule';
import { findNutritionConditions, nutritionNutrients, searchNutritionNutrients } from './nutrition';

describe('nutrition reference data', () => {
  it('covers the curated nutrient set with at least ten source entries per nutrient', () => {
    expect(nutritionNutrients).toHaveLength(45);
    expect(new Set(nutritionNutrients.map(({ id }) => id)).size).toBe(nutritionNutrients.length);
    expect(nutritionNutrients.filter(({ group }) => group === 'Essential amino acid')).toHaveLength(9);
    for (const nutrient of nutritionNutrients) {
      expect(nutrient.foods.length, nutrient.name).toBeGreaterThanOrEqual(10);
    }
  });

  it('searches nutrient aliases and foods while keeping condition matches causal and specific', () => {
    expect(searchNutritionNutrients('ascorbic acid').map(({ id }) => id)).toContain('vitamin-c');
    expect(searchNutritionNutrients('spinach').length).toBeGreaterThan(1);
    expect(findNutritionConditions('scurvy').map(({ nutrient, direction }) => [nutrient.id, direction])).toEqual([['vitamin-c', 'deficiency']]);
    expect(findNutritionConditions('goiter').map(({ nutrient }) => nutrient.id)).toContain('iodine');
    expect(findNutritionConditions('nonalcoholic fatty liver disease').map(({ nutrient }) => nutrient.id)).toContain('choline');
    expect(findNutritionConditions('hypertension')).toHaveLength(0);
  });
});

describe('nutrition learning module', () => {
  it('expands source lists and compares two practical food entries', async () => {
    const user = userEvent.setup();
    render(<NutritionLearningModule />);

    const table = screen.getByRole('table', { name: /carbohydrate food sources/i });
    expect(within(table).getAllByRole('row')).toHaveLength(11);
    await user.click(screen.getByRole('button', { name: 'Show 20 sources' }));
    expect(within(table).getAllByRole('row')).toHaveLength(21);

    const compareButtons = screen.getAllByRole('button', { name: /Add .* to comparison/ });
    await user.click(compareButtons[0]);
    await user.click(compareButtons[1]);
    expect(screen.getByRole('region', { name: 'Food comparison' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear comparison' }));
    expect(screen.queryByRole('region', { name: 'Food comparison' })).not.toBeInTheDocument();
  });

  it('finds a deficiency condition and reveals study-card answers', async () => {
    const user = userEvent.setup();
    render(<NutritionLearningModule />);

    await user.type(screen.getByRole('searchbox', { name: 'Search nutrients, foods, or conditions' }), 'scurvy');
    const conditionResults = screen.getByRole('region', { name: 'Condition search results' });
    expect(conditionResults).toHaveTextContent('Vitamin C');
    await user.click(within(conditionResults).getByRole('button', { name: 'Vitamin C' }));
    expect(screen.getByRole('heading', { name: 'Vitamin C' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reveal answer' }));
    expect(screen.getByText('Vitamin C (ascorbic acid).')).toBeInTheDocument();
  });
});
