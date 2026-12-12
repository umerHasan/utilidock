import '@testing-library/jest-dom/vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NutritionLearningModule } from '@/components/NutritionLearningModule';
import { findNutritionConditions, nutritionNutrients, searchNutritionNutrients } from './nutrition';
import {
  MAX_ITEMS_PER_PLATE,
  MAX_PLATES_PER_DAY,
  addItemToPlanner,
  addPlate,
  atomicFoods,
  buildQuizQuestion,
  coverageFor,
  defaultGrams,
  dishes,
  emptyPlanner,
  getFood,
  itemTotals,
  loadPlanner,
  loadRecipes,
  totalsForIngredients,
  type Recipe,
} from './nutrition-planner';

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

  it('works offline: switching every tab makes no network requests', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    render(<NutritionLearningModule />);

    for (const name of ['Foods & dishes', 'Recipe builder', 'Meal planner', 'Quiz']) {
      await user.click(screen.getByRole('tab', { name }));
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('mounts the quiz on first visit and asks a question with four options', async () => {
    const user = userEvent.setup();
    const { container } = render(<NutritionLearningModule />);

    await user.click(screen.getByRole('tab', { name: 'Quiz' }));
    expect(screen.getByRole('heading', { name: /Which of these foods has the most/ })).toBeInTheDocument();
    expect(container.querySelectorAll('.nutrition-quiz-option')).toHaveLength(4);
  });
});

describe('nutrition planner logic', () => {
  it('treats a missing published value as a gap, never as zero', () => {
    const totals = totalsForIngredients([{ foodId: atomicFoods[0].id, grams: 100 }]);
    expect(totals.amounts.chloride).toBeUndefined();
    expect(totals.gaps.chloride).toBe(1);
    expect(coverageFor(totals, 'chloride', 'male')).toMatchObject({ status: 'no-data', incomplete: true });
  });

  it('scales a recipe item by one serving of its total weight', () => {
    const food = atomicFoods.find((item) => (item.per100g['vitamin-c'] ?? 0) > 0);
    if (!food) throw new Error('Expected a food with vitamin C');
    const recipes: Recipe[] = [{ id: 'soup', name: 'Soup', servings: 4, ingredients: [{ foodId: food.id, grams: 400 }] }];
    const whole = totalsForIngredients([{ foodId: food.id, grams: 400 }]);

    expect(defaultGrams('recipe', 'soup', recipes)).toBe(100);
    expect(itemTotals({ kind: 'recipe', refId: 'soup', grams: 100 }, recipes)?.amounts['vitamin-c']).toBeCloseTo(whole.amounts['vitamin-c'] / 4);
  });

  it('builds quiz questions with distinct values and a correct answer that is the highest', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const question = buildQuizQuestion('vitamin-c', seed);
      if (!question) throw new Error(`No question for seed ${seed}`);
      const values = question.options.map((option) => option.value);
      expect(new Set(values).size).toBe(4);
      expect(question.options.find((option) => option.foodId === question.answerId)?.value).toBe(Math.max(...values));
    }
    expect(buildQuizQuestion('vitamin-c', 7)).toEqual(buildQuizQuestion('vitamin-c', 7));
  });

  it('ignores corrupt saved data and drops items that no longer exist', () => {
    expect(loadRecipes('{not json')).toEqual([]);
    expect(loadPlanner('{not json', []).sex).toBe('male');

    const raw = JSON.stringify({
      version: 1,
      sex: 'female',
      days: [[{ id: 'p1', name: 'Lunch', items: [
        { kind: 'food', refId: atomicFoods[0].id, grams: 100 },
        { kind: 'recipe', refId: 'missing', grams: 100 },
        { kind: 'food', refId: atomicFoods[0].id, grams: -5 },
      ] }]],
    });
    const loaded = loadPlanner(raw, []);
    expect(loaded.sex).toBe('female');
    expect(loaded.days[0][0].items).toHaveLength(1);
  });

  it('enforces the plate and item caps', () => {
    const item = { kind: 'food' as const, refId: atomicFoods[0].id, grams: 100 };
    let state = emptyPlanner();
    for (let i = 0; i < MAX_PLATES_PER_DAY + 2; i++) state = addPlate(state, 0, `Meal ${i}`);
    expect(state.days[0]).toHaveLength(MAX_PLATES_PER_DAY);

    const plateId = state.days[0][0].id;
    for (let i = 0; i < MAX_ITEMS_PER_PLATE; i++) state = addItemToPlanner(state, 0, plateId, item).state;
    expect(addItemToPlanner(state, 0, plateId, item).added).toBe(false);
  });

  it('links every dish ingredient to a known atomic food', () => {
    for (const dish of dishes) {
      for (const ingredient of dish.ingredients) {
        expect(getFood(ingredient.foodId), `${dish.name}: ${ingredient.foodId}`).toBeDefined();
      }
    }
  });
});
