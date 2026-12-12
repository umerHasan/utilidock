import profileJson from './nutrition-food-profiles.json';
import dishJson from './nutrition-dishes.json';

export type Sex = 'male' | 'female';
export type FoodSourceKind = 'food' | 'dish' | 'recipe';

export type FoodProfile = {
  id: string;
  name: string;
  group: string;
  fdcId: number;
  serving: { label: string; grams: number };
  per100g: Record<string, number | null>;
};

export type Ingredient = { foodId: string; grams: number };

export type Dish = {
  id: string;
  name: string;
  mealType: string;
  region: string;
  ingredients: Ingredient[];
};

export type Recipe = {
  id: string;
  name: string;
  servings: number;
  ingredients: Ingredient[];
};

export type PlateItem = { kind: FoodSourceKind; refId: string; grams: number };
export type Plate = { id: string; name: string; items: PlateItem[] };
export type PlannerState = { version: 1; sex: Sex; days: Plate[][] };

/** Amounts are sums over quantified foods; `gaps` counts ingredients with no published value. */
export type Totals = { grams: number; amounts: Record<string, number>; gaps: Record<string, number> };

export type DailyTarget = { male: number | null; female: number | null; upper: number | null };

export type Coverage = {
  value: number | null;
  target: number | null;
  upper: number | null;
  percent: number | null;
  status: 'met' | 'low' | 'high' | 'no-target' | 'no-data';
  incomplete: boolean;
};

export type QuizOption = { foodId: string; name: string; value: number };
export type QuizQuestion = { nutrientId: string; options: QuizOption[]; answerId: string };

export const DAY_COUNT = 7;
export const PLANNER_STORAGE_KEY = 'utilidock.nutrition.planner.v1';
export const RECIPE_STORAGE_KEY = 'utilidock.nutrition.recipes.v1';

export const MAX_GRAMS = 5000;
export const MAX_PLATES_PER_DAY = 12;
export const MAX_ITEMS_PER_PLATE = 40;
export const MAX_INGREDIENTS = 50;
export const MAX_SERVINGS = 50;

// Reference values from the app's nutrient records (nutrition.ts). Null means no fixed daily number.
export const dailyTargets: Record<string, DailyTarget> = {
  carbohydrate: { male: 130, female: 130, upper: null },
  fiber: { male: 38, female: 25, upper: null },
  water: { male: 3700, female: 2700, upper: null },
  'linoleic-acid': { male: 17, female: 12, upper: null },
  'alpha-linolenic-acid': { male: 1.6, female: 1.1, upper: null },
  'vitamin-a': { male: 900, female: 700, upper: 3000 },
  'vitamin-c': { male: 90, female: 75, upper: 2000 },
  'vitamin-d': { male: 15, female: 15, upper: 100 },
  'vitamin-e': { male: 15, female: 15, upper: null },
  'vitamin-k': { male: 120, female: 90, upper: null },
  thiamin: { male: 1.2, female: 1.1, upper: null },
  riboflavin: { male: 1.3, female: 1.1, upper: null },
  niacin: { male: 16, female: 14, upper: null },
  'pantothenic-acid': { male: 5, female: 5, upper: null },
  'vitamin-b6': { male: 1.3, female: 1.3, upper: 100 },
  biotin: { male: 30, female: 30, upper: null },
  folate: { male: 400, female: 400, upper: null },
  'vitamin-b12': { male: 2.4, female: 2.4, upper: null },
  choline: { male: 550, female: 425, upper: 3500 },
  calcium: { male: 1000, female: 1000, upper: 2500 },
  chloride: { male: 2300, female: 2300, upper: 3600 },
  chromium: { male: 35, female: 25, upper: null },
  copper: { male: 900, female: 900, upper: 10000 },
  fluoride: { male: 4, female: 3, upper: 10 },
  iodine: { male: 150, female: 150, upper: 1100 },
  iron: { male: 8, female: 18, upper: 45 },
  magnesium: { male: 420, female: 320, upper: null },
  manganese: { male: 2.3, female: 1.8, upper: 11 },
  molybdenum: { male: 45, female: 45, upper: 2000 },
  phosphorus: { male: 700, female: 700, upper: 4000 },
  potassium: { male: 3400, female: 2600, upper: null },
  selenium: { male: 55, female: 55, upper: 400 },
  sodium: { male: 1500, female: 1500, upper: null },
  zinc: { male: 11, female: 8, upper: 40 },
};

export const atomicFoods = (profileJson as unknown as { foods: FoodProfile[] }).foods;
export const dishes = (dishJson as unknown as { dishes: Dish[] }).dishes;
export const mealTypes = [...new Set(dishes.map((dish) => dish.mealType))];

const foodById = new Map(atomicFoods.map((food) => [food.id, food]));
const dishById = new Map(dishes.map((dish) => [dish.id, dish]));

export function getFood(id: string) {
  return foodById.get(id);
}

export function getDish(id: string) {
  return dishById.get(id);
}

export function emptyTotals(): Totals {
  return { grams: 0, amounts: {}, gaps: {} };
}

/** Sums ingredient nutrients. A null food value adds a gap, never a zero. */
export function totalsForIngredients(ingredients: Ingredient[]): Totals {
  const total = emptyTotals();
  for (const { foodId, grams } of ingredients) {
    const food = foodById.get(foodId);
    if (!food) continue;
    total.grams += grams;
    for (const [id, value] of Object.entries(food.per100g)) {
      if (value === null) {
        total.gaps[id] = (total.gaps[id] ?? 0) + 1;
      } else {
        total.amounts[id] = (total.amounts[id] ?? 0) + (value * grams) / 100;
      }
    }
  }
  return total;
}

export function sumTotals(list: Totals[]): Totals {
  const total = emptyTotals();
  for (const item of list) {
    total.grams += item.grams;
    for (const [id, value] of Object.entries(item.amounts)) total.amounts[id] = (total.amounts[id] ?? 0) + value;
    for (const [id, count] of Object.entries(item.gaps)) total.gaps[id] = (total.gaps[id] ?? 0) + count;
  }
  return total;
}

export function scaleTotals(totals: Totals, factor: number): Totals {
  const amounts: Record<string, number> = {};
  for (const [id, value] of Object.entries(totals.amounts)) amounts[id] = value * factor;
  return { grams: totals.grams * factor, amounts, gaps: { ...totals.gaps } };
}

/** Totals for the full recipe or dish as written (its total weight). */
export function sourceTotals(kind: FoodSourceKind, refId: string, recipes: Recipe[] = []): Totals | null {
  if (kind === 'food') {
    return foodById.has(refId) ? totalsForIngredients([{ foodId: refId, grams: 100 }]) : null;
  }
  if (kind === 'dish') {
    const dish = dishById.get(refId);
    return dish ? totalsForIngredients(dish.ingredients) : null;
  }
  const recipe = recipes.find((item) => item.id === refId);
  return recipe ? totalsForIngredients(recipe.ingredients) : null;
}

/** Totals for the grams of one plate item. Returns null if its source no longer exists. */
export function itemTotals(item: PlateItem, recipes: Recipe[] = []): Totals | null {
  const base = sourceTotals(item.kind, item.refId, recipes);
  if (!base || base.grams <= 0) return null;
  return scaleTotals(base, item.grams / base.grams);
}

export function plateTotals(plate: Plate, recipes: Recipe[] = []): Totals {
  return sumTotals(plate.items.map((item) => itemTotals(item, recipes)).filter((item): item is Totals => item !== null));
}

export function dayTotals(plates: Plate[], recipes: Recipe[] = []): Totals {
  return sumTotals(plates.map((plate) => plateTotals(plate, recipes)));
}

export function targetFor(nutrientId: string, sex: Sex): number | null {
  return dailyTargets[nutrientId]?.[sex] ?? null;
}

export function coverageFor(totals: Totals, nutrientId: string, sex: Sex): Coverage {
  const value = totals.amounts[nutrientId] ?? null;
  const target = targetFor(nutrientId, sex);
  const upper = dailyTargets[nutrientId]?.upper ?? null;
  const incomplete = (totals.gaps[nutrientId] ?? 0) > 0;

  if (value === null) return { value, target, upper, percent: null, status: 'no-data', incomplete };
  if (upper !== null && value > upper) return { value, target, upper, percent: null, status: 'high', incomplete };
  if (target === null) return { value, target, upper, percent: null, status: 'no-target', incomplete };

  const percent = (value / target) * 100;
  return { value, target, upper, percent, status: percent >= 100 ? 'met' : 'low', incomplete };
}

/** Nutrients with a fixed daily target, in the order they are defined. */
export function targetedNutrientIds() {
  return Object.keys(dailyTargets).filter((id) => dailyTargets[id].male !== null || dailyTargets[id].female !== null);
}

export function richestFoods(nutrientId: string, count = 5): FoodProfile[] {
  return atomicFoods
    .filter((food) => (food.per100g[nutrientId] ?? 0) > 0)
    .sort((a, b) => (b.per100g[nutrientId] ?? 0) - (a.per100g[nutrientId] ?? 0))
    .slice(0, count);
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds a "which food has the most?" question with distinct values, so exactly one option is correct. */
export function buildQuizQuestion(nutrientId: string, seed: number): QuizQuestion | null {
  const random = mulberry32(seed);
  const candidates = atomicFoods
    .map((food) => ({ foodId: food.id, name: food.name, value: food.per100g[nutrientId] ?? null }))
    .filter((item): item is QuizOption => item.value !== null)
    .sort(() => random() - 0.5);

  const picked: QuizOption[] = [];
  const seenValues = new Set<number>();
  for (const candidate of candidates) {
    if (seenValues.has(candidate.value)) continue;
    seenValues.add(candidate.value);
    picked.push(candidate);
    if (picked.length === 4) break;
  }
  if (picked.length < 4) return null;

  const answer = picked.reduce((best, item) => (item.value > best.value ? item : best));
  const options = [...picked].sort(() => random() - 0.5);
  return { nutrientId, options, answerId: answer.foodId };
}

export function createId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyPlanner(): PlannerState {
  return { version: 1, sex: 'male', days: Array.from({ length: DAY_COUNT }, () => []) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isGrams(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_GRAMS;
}

function isName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80;
}

function sanitizeIngredients(value: unknown): Ingredient[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_INGREDIENTS) return null;
  const ingredients: Ingredient[] = [];
  for (const item of value) {
    if (!isRecord(item) || typeof item.foodId !== 'string' || !foodById.has(item.foodId) || !isGrams(item.grams)) return null;
    ingredients.push({ foodId: item.foodId, grams: item.grams });
  }
  return ingredients;
}

export function sanitizeRecipes(value: unknown): Recipe[] {
  const list = isRecord(value) && Array.isArray(value.recipes) ? value.recipes : [];
  const recipes: Recipe[] = [];
  for (const item of list) {
    if (!isRecord(item) || typeof item.id !== 'string' || !isName(item.name)) continue;
    const servings = typeof item.servings === 'number' && Number.isInteger(item.servings) && item.servings >= 1 && item.servings <= MAX_SERVINGS ? item.servings : null;
    const ingredients = sanitizeIngredients(item.ingredients);
    if (servings === null || ingredients === null) continue;
    recipes.push({ id: item.id, name: item.name.trim(), servings, ingredients });
  }
  return recipes;
}

export function loadRecipes(raw: string | null): Recipe[] {
  try {
    return raw ? sanitizeRecipes(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function loadPlanner(raw: string | null, recipes: Recipe[]): PlannerState {
  const state = emptyPlanner();
  let parsed: unknown;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    return state;
  }
  if (!isRecord(parsed) || parsed.version !== 1) return state;
  if (parsed.sex === 'male' || parsed.sex === 'female') state.sex = parsed.sex;

  const recipeIds = new Set(recipes.map((recipe) => recipe.id));
  if (!Array.isArray(parsed.days)) return state;
  parsed.days.slice(0, DAY_COUNT).forEach((day, dayIndex) => {
    if (!Array.isArray(day)) return;
    state.days[dayIndex] = day.slice(0, MAX_PLATES_PER_DAY).flatMap((plate): Plate[] => {
      if (!isRecord(plate) || typeof plate.id !== 'string' || !isName(plate.name) || !Array.isArray(plate.items)) return [];
      const items = plate.items.slice(0, MAX_ITEMS_PER_PLATE).flatMap((item): PlateItem[] => {
        if (!isRecord(item) || !isGrams(item.grams) || typeof item.refId !== 'string') return [];
        const known =
          (item.kind === 'food' && foodById.has(item.refId)) ||
          (item.kind === 'dish' && dishById.has(item.refId)) ||
          (item.kind === 'recipe' && recipeIds.has(item.refId));
        return known ? [{ kind: item.kind as FoodSourceKind, refId: item.refId, grams: item.grams }] : [];
      });
      return [{ id: plate.id, name: plate.name.trim(), items }];
    });
  });
  return state;
}

function withDayPlates(state: PlannerState, dayIndex: number, plates: Plate[]): PlannerState {
  return { ...state, days: state.days.map((day, index) => (index === dayIndex ? plates : day)) };
}

export const MEAL_NAMES = ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Other'];

/** Grams that make sense to add by default: a food's serving, a dish's full weight, or one recipe serving. */
export function defaultGrams(kind: FoodSourceKind, refId: string, recipes: Recipe[] = []): number | null {
  if (kind === 'food') return getFood(refId)?.serving.grams ?? null;
  const base = sourceTotals(kind, refId, recipes);
  if (!base || base.grams <= 0) return null;
  if (kind === 'dish') return Math.min(MAX_GRAMS, Math.round(base.grams));
  const recipe = recipes.find((item) => item.id === refId);
  return recipe ? Math.min(MAX_GRAMS, Math.max(1, Math.round(base.grams / recipe.servings))) : null;
}

export function addPlate(state: PlannerState, dayIndex: number, name: string): PlannerState {
  const plates = state.days[dayIndex] ?? [];
  if (plates.length >= MAX_PLATES_PER_DAY) return state;
  return withDayPlates(state, dayIndex, [...plates, { id: createId('plate'), name: name.trim() || 'Meal', items: [] }]);
}

export function renamePlate(state: PlannerState, dayIndex: number, plateId: string, name: string): PlannerState {
  const trimmed = name.trim().slice(0, 80) || 'Meal';
  return withDayPlates(state, dayIndex, (state.days[dayIndex] ?? []).map((plate) => (plate.id === plateId ? { ...plate, name: trimmed } : plate)));
}

export function removePlate(state: PlannerState, dayIndex: number, plateId: string): PlannerState {
  return withDayPlates(state, dayIndex, (state.days[dayIndex] ?? []).filter((plate) => plate.id !== plateId));
}

/** Adds to the chosen plate, falling back to the day's first plate or a new plate. `added` is false when a cap is reached. */
export function addItemToPlanner(state: PlannerState, dayIndex: number, plateId: string | null, item: PlateItem) {
  const plates = state.days[dayIndex] ?? [];
  const target = plates.find((plate) => plate.id === plateId) ?? plates[0];
  if (!target) {
    const plate: Plate = { id: createId('plate'), name: 'Meal', items: [item] };
    return { state: withDayPlates(state, dayIndex, [plate]), added: true, plateId: plate.id };
  }
  if (target.items.length >= MAX_ITEMS_PER_PLATE) return { state, added: false, plateId: target.id };
  const updated = plates.map((plate) => (plate.id === target.id ? { ...plate, items: [...plate.items, item] } : plate));
  return { state: withDayPlates(state, dayIndex, updated), added: true, plateId: target.id };
}

export function updatePlateItem(state: PlannerState, dayIndex: number, plateId: string, itemIndex: number, changes: Partial<Pick<PlateItem, 'grams'>>): PlannerState {
  const plates = (state.days[dayIndex] ?? []).map((plate) =>
    plate.id === plateId
      ? { ...plate, items: plate.items.map((item, index) => (index === itemIndex ? { ...item, ...changes } : item)) }
      : plate,
  );
  return withDayPlates(state, dayIndex, plates);
}

export function removePlateItem(state: PlannerState, dayIndex: number, plateId: string, itemIndex: number): PlannerState {
  const plates = (state.days[dayIndex] ?? []).map((plate) =>
    plate.id === plateId ? { ...plate, items: plate.items.filter((_, index) => index !== itemIndex) } : plate,
  );
  return withDayPlates(state, dayIndex, plates);
}

export function removeRecipeFromPlanner(state: PlannerState, recipeId: string): PlannerState {
  return {
    ...state,
    days: state.days.map((plates) =>
      plates.map((plate) => ({
        ...plate,
        items: plate.items.filter((item) => item.kind !== 'recipe' || item.refId !== recipeId),
      })),
    ),
  };
}
