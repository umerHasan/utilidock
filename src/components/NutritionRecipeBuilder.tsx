'use client';

import { useMemo, useState } from 'react';
import { ChefHat, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  MAX_INGREDIENTS,
  MAX_SERVINGS,
  atomicFoods,
  createId,
  defaultGrams as plannerDefaultGrams,
  getFood,
  scaleTotals,
  totalsForIngredients,
  type Ingredient,
  type PlateItem,
  type Recipe,
  type Sex,
} from '@/lib/nutrition-planner';
import { NutrientTiles, SearchField, clampGrams, dayLabels, formatAmount, matchesQuery, nutrientById } from './NutritionShared';

type Draft = { foodId: string; grams: string };

const previewIds = ['protein', 'fiber', 'vitamin-c', 'iron', 'calcium', 'potassium'];

export function NutritionRecipeBuilder({
  recipes,
  sex,
  dayIndex,
  onSave,
  onDelete,
  onAddToDay,
}: {
  recipes: Recipe[];
  sex: Sex;
  dayIndex: number;
  onSave: (recipe: Recipe) => void;
  onDelete: (id: string) => void;
  onAddToDay: (item: PlateItem) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [servings, setServings] = useState('4');
  const [draft, setDraft] = useState<Draft[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const matches = useMemo(
    () => (query.trim() ? atomicFoods.filter((food) => matchesQuery(query, food.name, food.group)).slice(0, 12) : []),
    [query],
  );

  const servingCount = Math.min(MAX_SERVINGS, Math.max(1, Math.round(Number(servings)) || 1));
  const preview = useMemo(() => {
    const valid = draft.flatMap((row) => {
      const grams = clampGrams(row.grams);
      return grams === null ? [] : [{ foodId: row.foodId, grams }];
    });
    return scaleTotals(totalsForIngredients(valid), 1 / servingCount);
  }, [draft, servingCount]);

  function resetDraft() {
    setEditingId(null);
    setName('');
    setServings('4');
    setDraft([]);
    setQuery('');
  }

  function loadRecipe(recipe: Recipe) {
    setEditingId(recipe.id);
    setName(recipe.name);
    setServings(String(recipe.servings));
    setDraft(recipe.ingredients.map((ingredient) => ({ foodId: ingredient.foodId, grams: String(ingredient.grams) })));
    setMessage(null);
  }

  function addIngredient(foodId: string) {
    if (draft.length >= MAX_INGREDIENTS) {
      setMessage({ tone: 'error', text: `A recipe can hold up to ${MAX_INGREDIENTS} ingredients.` });
      return;
    }
    const grams = plannerDefaultGrams('food', foodId) ?? 100;
    setDraft((rows) => [...rows, { foodId, grams: String(grams) }]);
    setQuery('');
  }

  function save() {
    const trimmed = name.trim();
    const count = Number(servings);
    if (!trimmed) {
      setMessage({ tone: 'error', text: 'Give the recipe a name before saving.' });
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > MAX_SERVINGS) {
      setMessage({ tone: 'error', text: `Servings must be a whole number from 1 to ${MAX_SERVINGS}.` });
      return;
    }
    if (draft.length === 0) {
      setMessage({ tone: 'error', text: 'Add at least one ingredient.' });
      return;
    }
    const ingredients: Ingredient[] = [];
    for (const row of draft) {
      const grams = clampGrams(row.grams);
      if (grams === null) {
        setMessage({ tone: 'error', text: `Enter a gram amount for ${getFood(row.foodId)?.name ?? 'each ingredient'}.` });
        return;
      }
      ingredients.push({ foodId: row.foodId, grams });
    }
    const id = editingId ?? createId('recipe');
    onSave({ id, name: trimmed.slice(0, 80), servings: count, ingredients });
    setEditingId(id);
    setMessage({ tone: 'ok', text: 'Recipe saved. Its nutrient totals are shown per serving.' });
  }

  function remove(recipe: Recipe) {
    onDelete(recipe.id);
    if (editingId === recipe.id) resetDraft();
  }

  return (
    <div className="nutrition-recipes">
      <section className="nutrition-recipe-editor" aria-label="Recipe editor">
        <div className="nutrition-section-heading">
          <div>
            <span className="nutrition-overline">{editingId ? 'Editing recipe' : 'New recipe'}</span>
            <h3>{editingId ? name || 'Untitled recipe' : 'Build a dish from atomic foods'}</h3>
          </div>
          {(editingId || draft.length > 0 || name) && (
            <button type="button" className="nutrition-text-button" onClick={resetDraft}>
              <X size={18} aria-hidden="true" /> Start a new recipe
            </button>
          )}
        </div>

        <div className="nutrition-form-row">
          <label className="nutrition-field">
            <span>Recipe name</span>
            <input value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder="e.g. Grandma’s lentil soup" />
          </label>
          <label className="nutrition-field nutrition-field-small">
            <span>Servings</span>
            <input type="number" inputMode="numeric" min={1} max={MAX_SERVINGS} value={servings} onChange={(event) => setServings(event.target.value)} />
          </label>
        </div>

        <div className="nutrition-picker">
          <SearchField
            value={query}
            onChange={setQuery}
            label="Search atomic foods to add"
            placeholder="Search an atomic food to add, like “chicken breast” or “brown rice”"
          />
          {matches.length > 0 && (
            <ul className="nutrition-picker-results" aria-label="Matching foods">
              {matches.map((food) => (
                <li key={food.id}>
                  <span>{food.name}<small>{food.group}</small></span>
                  <button type="button" onClick={() => addIngredient(food.id)} aria-label={`Add ${food.name} to recipe`}>
                    <Plus size={16} aria-hidden="true" /> Add
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {draft.length > 0 ? (
          <ul className="nutrition-ingredient-rows" aria-label="Recipe ingredients">
            {draft.map((row, index) => (
              <li key={`${row.foodId}-${index}`}>
                <span>{getFood(row.foodId)?.name ?? row.foodId}</span>
                <label>
                  <span className="visually-hidden">Grams of {getFood(row.foodId)?.name ?? 'ingredient'}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={5000}
                    value={row.grams}
                    onChange={(event) => setDraft((rows) => rows.map((item, i) => (i === index ? { ...item, grams: event.target.value } : item)))}
                  />
                  <span>g</span>
                </label>
                <button type="button" className="nutrition-icon-button" aria-label={`Remove ${getFood(row.foodId)?.name ?? 'ingredient'}`} onClick={() => setDraft((rows) => rows.filter((_, i) => i !== index))}>
                  <X size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="nutrition-empty">No ingredients yet. Search above and add atomic foods; their nutrients are combined for you.</p>
        )}

        <div className="nutrition-preview">
          <h4>Nutrients per serving ({servingCount} {servingCount === 1 ? 'serving' : 'servings'} total)</h4>
          {draft.length > 0 ? (
            <NutrientTiles totals={preview} sex={sex} label="Per-serving nutrient totals" />
          ) : (
            <p className="nutrition-empty">Totals appear as you add ingredients.</p>
          )}
          <p className="nutrition-hint">Totals come only from the atomic foods above. A food without a published value adds a note instead of a zero.</p>
        </div>

        <div className="nutrition-actions">
          <button type="button" className="nutrition-primary" onClick={save}>
            <ChefHat size={18} aria-hidden="true" /> {editingId ? 'Save changes' : 'Save recipe'}
          </button>
          {message && <p role="status" className={message.tone === 'error' ? 'nutrition-error' : 'nutrition-ok'}>{message.text}</p>}
        </div>
      </section>

      <section className="nutrition-saved" aria-label="Saved recipes">
        <h3>Your recipes ({recipes.length})</h3>
        {recipes.length === 0 && <p className="nutrition-empty">Saved recipes appear here. They stay on this device.</p>}
        <div className="nutrition-grid">
          {recipes.map((recipe) => {
            const perServing = scaleTotals(totalsForIngredients(recipe.ingredients), 1 / recipe.servings);
            return (
              <article key={recipe.id} className={`nutrition-card${editingId === recipe.id ? ' is-editing' : ''}`}>
                <header>
                  <span className="nutrition-badge">{recipe.servings} servings</span>
                  <h4>{recipe.name}</h4>
                  <p>{recipe.ingredients.length} ingredients</p>
                </header>
                <ul className="nutrition-highlights" aria-label={`${recipe.name} nutrients per serving`}>
                  {previewIds.map((id) => {
                    const value = perServing.amounts[id];
                    const nutrient = nutrientById.get(id);
                    if (!nutrient) return null;
                    return (
                      <li key={id}>
                        <span>{nutrient.shortName}</span>
                        <strong>{value === undefined ? 'No data' : formatAmount(value, nutrient.unit)}</strong>
                      </li>
                    );
                  })}
                </ul>
                <div className="nutrition-card-actions">
                  <button type="button" className="nutrition-add" onClick={() => onAddToDay({ kind: 'recipe', refId: recipe.id, grams: plannerDefaultGrams('recipe', recipe.id, recipes) ?? 100 })}>
                    <Plus size={18} aria-hidden="true" /> Add 1 serving to {dayLabels[dayIndex]}
                  </button>
                  <button type="button" className="nutrition-secondary" onClick={() => loadRecipe(recipe)}>
                    <Pencil size={16} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" className="nutrition-secondary nutrition-danger" onClick={() => remove(recipe)}>
                    <Trash2 size={16} aria-hidden="true" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
