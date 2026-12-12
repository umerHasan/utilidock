'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  atomicFoods,
  coverageFor,
  defaultGrams as plannerDefaultGrams,
  dishes,
  getFood,
  mealTypes,
  totalsForIngredients,
  type Dish,
  type FoodProfile,
  type PlateItem,
  type Sex,
} from '@/lib/nutrition-planner';
import { dayLabels, formatAmount, matchesQuery, nutrientById, SearchField } from './NutritionShared';

const highlightIds = ['protein', 'fiber', 'vitamin-c', 'iron', 'calcium', 'potassium'];

const dishTotals = new Map(dishes.map((dish) => [dish.id, totalsForIngredients(dish.ingredients)]));

function Highlights({ values, sex, perLabel }: { values: Record<string, number | null>; sex: Sex; perLabel: string }) {
  return (
    <ul className="nutrition-highlights" aria-label={perLabel}>
      {highlightIds.map((id) => {
        const nutrient = nutrientById.get(id);
        const value = values[id] ?? null;
        if (!nutrient) return null;
        const percent = coverageFor({ grams: 0, amounts: { [id]: value ?? 0 }, gaps: {} }, id, sex).percent;
        return (
          <li key={id}>
            <span>{nutrient.shortName}</span>
            <strong>{value === null ? 'No data' : formatAmount(value, nutrient.unit)}</strong>
            {value !== null && percent !== null && <small>{Math.round(percent)}% of daily</small>}
          </li>
        );
      })}
    </ul>
  );
}

function FoodCard({ food, sex, dayIndex, onAdd }: { food: FoodProfile; sex: Sex; dayIndex: number; onAdd: (item: PlateItem) => void }) {
  const grams = plannerDefaultGrams('food', food.id) ?? 100;
  const scale = grams / 100;
  const perServing: Record<string, number | null> = {};
  for (const id of highlightIds) {
    const value = food.per100g[id];
    perServing[id] = value === null || value === undefined ? null : value * scale;
  }

  return (
    <article className="nutrition-card">
      <header>
        <span className="nutrition-badge">{food.group}</span>
        <h3>{food.name}</h3>
        <p>{food.serving.label}{food.serving.label ? ` · ${grams} g` : ''}</p>
      </header>
      <Highlights values={perServing} sex={sex} perLabel={`${food.name} nutrients per ${grams} g`} />
      <button type="button" className="nutrition-add" onClick={() => onAdd({ kind: 'food', refId: food.id, grams })}>
        <Plus size={18} aria-hidden="true" /> Add to {dayLabels[dayIndex]}
      </button>
    </article>
  );
}

function DishCard({ dish, sex, dayIndex, onAdd }: { dish: Dish; sex: Sex; dayIndex: number; onAdd: (item: PlateItem) => void }) {
  const totals = dishTotals.get(dish.id) ?? totalsForIngredients(dish.ingredients);
  const grams = plannerDefaultGrams('dish', dish.id) ?? Math.round(totals.grams);
  const values: Record<string, number | null> = {};
  for (const id of highlightIds) {
    values[id] = totals.amounts[id] ?? null;
  }

  return (
    <article className="nutrition-card">
      <header>
        <span className="nutrition-badge">{dish.region}</span>
        <h3>{dish.name}</h3>
        <p>Whole dish · {grams} g</p>
      </header>
      <Highlights values={values} sex={sex} perLabel={`${dish.name} nutrients for the whole dish`} />
      <details className="nutrition-ingredients">
        <summary>Ingredients ({dish.ingredients.length})</summary>
        <ul>
          {dish.ingredients.map((ingredient) => (
            <li key={ingredient.foodId}>
              <span>{getFood(ingredient.foodId)?.name ?? ingredient.foodId}</span>
              <small>{ingredient.grams} g</small>
            </li>
          ))}
        </ul>
      </details>
      <button type="button" className="nutrition-add" onClick={() => onAdd({ kind: 'dish', refId: dish.id, grams })}>
        <Plus size={18} aria-hidden="true" /> Add to {dayLabels[dayIndex]}
      </button>
    </article>
  );
}

export function NutritionFoodLibrary({ sex, dayIndex, onAdd }: { sex: Sex; dayIndex: number; onAdd: (item: PlateItem) => void }) {
  const [view, setView] = useState<'foods' | 'dishes'>('foods');
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('All');
  const [mealType, setMealType] = useState('All');

  const groups = useMemo(() => [...new Set(atomicFoods.map((food) => food.group))].sort(), []);
  const visibleFoods = atomicFoods.filter(
    (food) => (group === 'All' || food.group === group) && matchesQuery(query, food.name, food.group),
  );
  const visibleDishes = dishes.filter(
    (dish) => (mealType === 'All' || dish.mealType === mealType) && matchesQuery(query, dish.name, dish.region, dish.mealType),
  );

  return (
    <div className="nutrition-library">
      <div className="nutrition-segmented nutrition-wide" role="radiogroup" aria-label="Library view">
        <button type="button" role="radio" aria-checked={view === 'foods'} className={view === 'foods' ? 'active' : ''} onClick={() => setView('foods')}>
          Atomic foods ({atomicFoods.length})
        </button>
        <button type="button" role="radio" aria-checked={view === 'dishes'} className={view === 'dishes' ? 'active' : ''} onClick={() => setView('dishes')}>
          Common dishes ({dishes.length})
        </button>
      </div>

      <div className="nutrition-toolbar">
        <SearchField
          value={query}
          onChange={setQuery}
          label={view === 'foods' ? 'Search foods' : 'Search dishes'}
          placeholder={view === 'foods' ? 'Search foods, like “lentils” or “spinach”' : 'Search dishes, like “pad thai” or “oatmeal”'}
        />
        {view === 'foods' ? (
          <label className="nutrition-select">
            <span>Food group</span>
            <select value={group} onChange={(event) => setGroup(event.target.value)}>
              <option value="All">All groups</option>
              {groups.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
        ) : null}
      </div>

      {view === 'dishes' && (
        <div className="nutrition-chips" role="group" aria-label="Meal type">
          {['All', ...mealTypes].map((item) => (
            <button type="button" key={item} className={mealType === item ? 'active' : ''} aria-pressed={mealType === item} onClick={() => setMealType(item)}>
              {item}
            </button>
          ))}
        </div>
      )}

      <p className="nutrition-count" aria-live="polite">
        {view === 'foods'
          ? `${visibleFoods.length} foods shown. Values are per 100 g and per serving; missing values are not counted as zero.`
          : `${visibleDishes.length} dishes shown. Totals are for the whole dish and use the ingredients listed.`}
      </p>

      <div className="nutrition-grid">
        {view === 'foods'
          ? visibleFoods.map((food) => <FoodCard key={food.id} food={food} sex={sex} dayIndex={dayIndex} onAdd={onAdd} />)
          : visibleDishes.map((dish) => <DishCard key={dish.id} dish={dish} sex={sex} dayIndex={dayIndex} onAdd={onAdd} />)}
      </div>
      {(view === 'foods' ? visibleFoods.length : visibleDishes.length) === 0 && (
        <p className="nutrition-empty">Nothing matches that search. Try a shorter word or choose another meal type.</p>
      )}
    </div>
  );
}
