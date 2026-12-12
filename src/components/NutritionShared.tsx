'use client';

import { nutritionNutrients } from '@/lib/nutrition';
import {
  DAY_COUNT,
  MAX_GRAMS,
  coverageFor,
  getDish,
  getFood,
  targetedNutrientIds,
  type FoodSourceKind,
  type Recipe,
  type Sex,
  type Totals,
} from '@/lib/nutrition-planner';

export const nutrientById = new Map(nutritionNutrients.map((nutrient) => [nutrient.id, nutrient]));

export const dayLabels = Array.from({ length: DAY_COUNT }, (_, index) => `Day ${index + 1}`);

export function sourceName(kind: FoodSourceKind, refId: string, recipes: Recipe[]) {
  if (kind === 'food') return getFood(refId)?.name ?? refId;
  if (kind === 'dish') return getDish(refId)?.name ?? refId;
  return recipes.find((recipe) => recipe.id === refId)?.name ?? 'Deleted recipe';
}

export const sourceKindLabel: Record<FoodSourceKind, string> = {
  food: 'Food',
  dish: 'Dish',
  recipe: 'My recipe',
};

/** Counts targets that have data and are at or above their daily reference. */
export function countTargetsMet(totals: Totals, sex: Sex) {
  let met = 0;
  let measured = 0;
  for (const id of targetedNutrientIds()) {
    const status = coverageFor(totals, id, sex).status;
    if (status === 'met' || status === 'low') measured += 1;
    if (status === 'met') met += 1;
  }
  return { met, measured };
}

export function formatAmount(value: number, unit: string) {
  const size = Math.abs(value);
  const places = size >= 100 ? 0 : size >= 10 ? 1 : size >= 1 ? 2 : 3;
  return `${value.toLocaleString('en-US', { maximumFractionDigits: places })} ${unit}`;
}

const statusLabel = {
  met: 'Target met',
  low: 'Below target',
  high: 'Above upper limit',
  'no-target': 'No fixed daily target',
  'no-data': 'No data in these foods',
} as const;

export function SexToggle({ value, onChange }: { value: Sex; onChange: (sex: Sex) => void }) {
  return (
    <div className="nutrition-segmented" role="radiogroup" aria-label="Adult reference values">
      {(['male', 'female'] as const).map((option) => (
        <button
          type="button"
          role="radio"
          key={option}
          aria-checked={value === option}
          className={value === option ? 'active' : ''}
          onClick={() => onChange(option)}
        >
          {option === 'male' ? 'Men' : 'Women'}
        </button>
      ))}
    </div>
  );
}

/** Daily-value tiles for every nutrient with a fixed target. Percentages are of the selected adult reference. */
export function NutrientTiles({ totals, sex, label }: { totals: Totals; sex: Sex; label: string }) {
  const empty = totals.grams === 0;
  return (
    <ul className="nutrition-tiles" aria-label={label}>
      {targetedNutrientIds().map((id) => {
        const nutrient = nutrientById.get(id);
        if (!nutrient) return null;
        const coverage = coverageFor(totals, id, sex);
        const width = coverage.percent === null ? 0 : Math.min(coverage.percent, 100);
        const value = empty ? formatAmount(0, nutrient.unit) : coverage.value === null ? 'No data' : formatAmount(coverage.value, nutrient.unit);
        const target = coverage.target === null ? '' : `of ${formatAmount(coverage.target, nutrient.unit)}`;
        return (
          <li key={id} className={`nutrition-tile nutrition-tile-${coverage.status}`}>
            <div className="nutrition-tile-top">
              <span>{nutrient.shortName}</span>
              {coverage.percent !== null && <strong>{Math.round(coverage.percent)}%</strong>}
            </div>
            <div className="nutrition-tile-value">{value}</div>
            {target && <div className="nutrition-tile-target">{target}</div>}
            <div className="nutrition-meter" aria-hidden="true"><span style={{ width: `${width}%` }} /></div>
            <div className="nutrition-tile-status">
              {empty ? 'Add foods to see totals' : statusLabel[coverage.status]}
              {!empty && coverage.incomplete && <em> · some foods lack data</em>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function SearchField({ value, onChange, label, placeholder }: { value: string; onChange: (value: string) => void; label: string; placeholder: string }) {
  return (
    <label className="nutrition-search">
      <span className="visually-hidden">{label}</span>
      <input type="search" value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function matchesQuery(query: string, ...fields: string[]) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((field) => field.toLowerCase().includes(needle));
}

/** Clamps a typed gram value to the allowed range; returns null for values that are not numbers. */
export function clampGrams(raw: string) {
  const value = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(value)) return null;
  return Math.min(MAX_GRAMS, Math.max(1, Math.round(value)));
}
