'use client';

import { useMemo, useState } from 'react';
import { CalendarDays, Plus, Trash2, X } from 'lucide-react';
import {
  DAY_COUNT,
  MAX_ITEMS_PER_PLATE,
  MAX_PLATES_PER_DAY,
  MEAL_NAMES,
  addItemToPlanner,
  addPlate,
  atomicFoods,
  dayTotals,
  dishes,
  defaultGrams as plannerDefaultGrams,
  itemTotals,
  removePlate,
  removePlateItem,
  renamePlate,
  updatePlateItem,
  type FoodSourceKind,
  type PlateItem,
  type PlannerState,
  type Recipe,
} from '@/lib/nutrition-planner';
import {
  NutrientTiles,
  SearchField,
  clampGrams,
  countTargetsMet,
  dayLabels,
  formatAmount,
  matchesQuery,
  nutrientById,
  sourceKindLabel,
  sourceName,
} from './NutritionShared';

const plateHighlights = ['protein', 'fiber', 'calcium'];

type Candidate = { kind: FoodSourceKind; refId: string; name: string; detail: string };

export function NutritionMealPlanner({
  planner,
  setPlanner,
  recipes,
  dayIndex,
  onDayChange,
  onNotice,
}: {
  planner: PlannerState;
  setPlanner: (state: PlannerState) => void;
  recipes: Recipe[];
  dayIndex: number;
  onDayChange: (day: number) => void;
  onNotice: (text: string) => void;
}) {
  const [mealName, setMealName] = useState<string>(MEAL_NAMES[0]);
  const [targetPlateId, setTargetPlateId] = useState('');
  const [query, setQuery] = useState('');

  const plates = useMemo(() => planner.days[dayIndex] ?? [], [planner.days, dayIndex]);
  const totals = useMemo(() => dayTotals(plates, recipes), [plates, recipes]);
  const weekSummary = useMemo(
    () => planner.days.map((day) => countTargetsMet(dayTotals(day, recipes), planner.sex)),
    [planner.days, planner.sex, recipes],
  );

  const candidates = useMemo<Candidate[]>(() => {
    if (!query.trim()) return [];
    const foods = atomicFoods
      .filter((food) => matchesQuery(query, food.name, food.group))
      .map((food) => ({ kind: 'food' as const, refId: food.id, name: food.name, detail: `Food · ${food.group}` }));
    const dishList = dishes
      .filter((dish) => matchesQuery(query, dish.name, dish.mealType, dish.region))
      .map((dish) => ({ kind: 'dish' as const, refId: dish.id, name: dish.name, detail: `Dish · ${dish.mealType}` }));
    const recipeList = recipes
      .filter((recipe) => matchesQuery(query, recipe.name))
      .map((recipe) => ({ kind: 'recipe' as const, refId: recipe.id, name: recipe.name, detail: sourceKindLabel.recipe }));
    return [...recipeList, ...dishList, ...foods].slice(0, 30);
  }, [query, recipes]);

  function addCandidate(candidate: Candidate) {
    const grams = plannerDefaultGrams(candidate.kind, candidate.refId, recipes) ?? 100;
    const result = addItemToPlanner(planner, dayIndex, targetPlateId || null, { kind: candidate.kind, refId: candidate.refId, grams });
    if (!result.added) {
      onNotice(`This meal already has ${MAX_ITEMS_PER_PLATE} items. Start another meal or remove one.`);
      return;
    }
    setPlanner(result.state);
    onNotice(`Added ${candidate.name} to ${dayLabels[dayIndex]}.`);
  }

  function createPlate() {
    if (plates.length >= MAX_PLATES_PER_DAY) {
      onNotice(`A day can hold up to ${MAX_PLATES_PER_DAY} meals.`);
      return;
    }
    setPlanner(addPlate(planner, dayIndex, mealName));
    onNotice(`Added ${mealName} to ${dayLabels[dayIndex]}.`);
  }

  function changeGrams(plateId: string, index: number, raw: string, previous: number) {
    const grams = clampGrams(raw);
    if (grams === null) {
      onNotice('Enter a gram amount from 1 to 5000.');
      return previous;
    }
    setPlanner(updatePlateItem(planner, dayIndex, plateId, index, { grams }));
    return grams;
  }

  return (
    <div className="nutrition-planner">
      <div className="nutrition-planner-top">
        <p className="nutrition-hint">Targets use US adult reference values for the selected group. Choose a meal, add foods or dishes, and adjust grams.</p>
      </div>

      <div className="nutrition-day-strip" role="group" aria-label="Choose a day">
        {Array.from({ length: DAY_COUNT }, (_, index) => {
          const items = (planner.days[index] ?? []).reduce((sum, plate) => sum + plate.items.length, 0);
          const summary = weekSummary[index];
          return (
            <button type="button" key={index} aria-pressed={index === dayIndex} className={index === dayIndex ? 'active' : ''} onClick={() => onDayChange(index)}>
              <span>{dayLabels[index]}</span>
              <small>{items} {items === 1 ? 'item' : 'items'}{summary.measured > 0 ? ` · ${summary.met}/${summary.measured} met` : ''}</small>
            </button>
          );
        })}
      </div>

      <section className="nutrition-day-totals" aria-label={`${dayLabels[dayIndex]} totals`}>
        <div className="nutrition-section-heading">
          <div>
            <span className="nutrition-overline">{dayLabels[dayIndex]} total</span>
            <h3>{plates.length === 0 ? 'Nothing planned yet' : `${plates.length} ${plates.length === 1 ? 'meal' : 'meals'} planned`}</h3>
          </div>
          <CalendarDays size={24} aria-hidden="true" />
        </div>
        <NutrientTiles totals={totals} sex={planner.sex} label={`${dayLabels[dayIndex]} nutrient totals`} />
      </section>

      <div className="nutrition-planner-grid">
        <section className="nutrition-plates" aria-label={`Meals on ${dayLabels[dayIndex]}`}>
          {plates.length === 0 && <p className="nutrition-empty">No meals yet. Add a meal below, then fill it from the picker.</p>}
          {plates.map((plate) => {
            const summary = plateSummary(plate.items, recipes);
            return (
              <article key={plate.id} className="nutrition-plate">
                <header>
                  <input
                    key={plate.id}
                    className="nutrition-plate-name"
                    defaultValue={plate.name}
                    aria-label="Meal name"
                    maxLength={80}
                    onBlur={(event) => setPlanner(renamePlate(planner, dayIndex, plate.id, event.target.value))}
                  />
                  <button type="button" className="nutrition-icon-button" aria-label={`Remove ${plate.name}`} onClick={() => setPlanner(removePlate(planner, dayIndex, plate.id))}>
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </header>
                {plate.items.length === 0 ? (
                  <p className="nutrition-empty">Empty. Pick foods or dishes below.</p>
                ) : (
                  <ul className="nutrition-plate-items">
                    {plate.items.map((item, index) => (
                      <li key={`${item.kind}-${item.refId}-${index}`}>
                        <div>
                          <span>{sourceName(item.kind, item.refId, recipes)}</span>
                          <small>{sourceKindLabel[item.kind]}</small>
                        </div>
                        <label>
                          <span className="visually-hidden">Grams</span>
                          <input
                            key={item.grams}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={5000}
                            defaultValue={item.grams}
                            onBlur={(event) => {
                              const grams = changeGrams(plate.id, index, event.target.value, item.grams);
                              event.target.value = String(grams);
                            }}
                          />
                          <span>g</span>
                        </label>
                        <button type="button" className="nutrition-icon-button" aria-label={`Remove ${sourceName(item.kind, item.refId, recipes)}`} onClick={() => setPlanner(removePlateItem(planner, dayIndex, plate.id, index))}>
                          <X size={18} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {summary.length > 0 && (
                  <ul className="nutrition-plate-summary" aria-label={`${plate.name} highlights`}>
                    {summary.map(({ id, text }) => <li key={id}>{text}</li>)}
                  </ul>
                )}
              </article>
            );
          })}

          <div className="nutrition-new-plate">
            <label className="nutrition-field nutrition-field-small">
              <span>New meal</span>
              <select value={mealName} onChange={(event) => setMealName(event.target.value)}>
                {MEAL_NAMES.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </label>
            <button type="button" className="nutrition-secondary" onClick={createPlate} disabled={plates.length >= MAX_PLATES_PER_DAY}>
              <Plus size={18} aria-hidden="true" /> Add meal
            </button>
          </div>
        </section>

        <section className="nutrition-picker-panel" aria-label="Add to meal">
          <h3>Add to a meal</h3>
          <label className="nutrition-field">
            <span>Meal</span>
            <select value={targetPlateId} onChange={(event) => setTargetPlateId(event.target.value)}>
              <option value="">{plates[0] ? `First meal (${plates[0].name})` : 'New “Meal” (created automatically)'}</option>
              {plates.map((plate) => <option key={plate.id} value={plate.id}>{plate.name}</option>)}
            </select>
          </label>
          <SearchField value={query} onChange={setQuery} label="Search foods, dishes, and recipes" placeholder="Search foods, dishes, or your recipes" />
          {query.trim() === '' ? (
            <p className="nutrition-hint">Search {atomicFoods.length} foods, {dishes.length} dishes, or your {recipes.length} saved recipes.</p>
          ) : candidates.length === 0 ? (
            <p className="nutrition-empty">Nothing matches that search.</p>
          ) : (
            <ul className="nutrition-picker-results" aria-label="Matching items">
              {candidates.map((candidate) => (
                <li key={`${candidate.kind}-${candidate.refId}`}>
                  <span>{candidate.name}<small>{candidate.detail}</small></span>
                  <button type="button" onClick={() => addCandidate(candidate)} aria-label={`Add ${candidate.name} to ${dayLabels[dayIndex]}`}>
                    <Plus size={16} aria-hidden="true" /> Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="nutrition-week" aria-label="Week overview">
        <h3>Week at a glance</h3>
        <p className="nutrition-hint">Counts show targets with data that reach the selected adult reference. Missing values are not treated as met.</p>
        <table>
          <thead><tr><th scope="col">Day</th><th scope="col">Items</th><th scope="col">Targets met</th></tr></thead>
          <tbody>
            {planner.days.map((day, index) => {
              const items = day.reduce((sum, plate) => sum + plate.items.length, 0);
              const summary = weekSummary[index];
              return (
                <tr key={index}>
                  <th scope="row">{dayLabels[index]}</th>
                  <td>{items}</td>
                  <td>{summary.measured === 0 ? '—' : `${summary.met} of ${summary.measured}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}

function plateSummary(items: PlateItem[], recipes: Recipe[]) {
  const totals = items.flatMap((item) => itemTotals(item, recipes) ?? []);
  if (totals.length === 0) return [];
  return plateHighlights.flatMap((id) => {
    const value = totals.reduce((sum, item) => sum + (item.amounts[id] ?? 0), 0);
    const nutrient = nutrientById.get(id);
    return nutrient ? [{ id, text: `${nutrient.shortName}: ${formatAmount(value, nutrient.unit)}` }] : [];
  });
}
