'use client';

import { useMemo, useState } from 'react';
import { Check, ChevronDown, Search, Sparkles } from 'lucide-react';
import {
  findNutritionConditions,
  nutritionNutrients,
  searchNutritionNutrients,
  studyCards,
  type FoodSource,
  type NutritionNutrient,
} from '@/lib/nutrition';

type NutrientFilter = 'All' | 'Macronutrient' | 'Essential amino acid' | 'Vitamin' | 'Vitamin-like nutrient' | 'Mineral';

const nutrientFilters = ['All', 'Macronutrient', 'Essential amino acid', 'Vitamin', 'Vitamin-like nutrient', 'Mineral'] as const;

function amount(value: number | null, unit: string) {
  if (value === null) return 'Not reported';
  const places = Math.abs(value) < 1 ? 3 : 2;
  return `${value.toLocaleString('en-US', { maximumFractionDigits: places })} ${unit}`;
}

function FoodComparison({ foods, unit, onClear }: { foods: FoodSource[]; unit: string; onClear: () => void }) {
  if (foods.length < 2) return null;

  return (
    <section className="nutrition-compare" aria-label="Food comparison">
      <div className="nutrition-section-heading">
        <div>
          <span className="nutrition-overline">Side by side</span>
          <h3>Compare these foods</h3>
        </div>
        <button type="button" className="nutrition-text-button" onClick={onClear}>Clear comparison</button>
      </div>
      <div className="nutrition-compare-grid">
        {foods.map((food) => (
          <article key={`${food.food}-${food.fdcId ?? food.servingText}`} className="nutrition-compare-card">
            <h4>{food.food}</h4>
            <dl>
              <div><dt>Per serving{food.servingText ? ` (${food.servingText})` : ''}</dt><dd>{amount(food.servingAmount, unit)}</dd></div>
              <div><dt>Per 100 g</dt><dd>{amount(food.per100g, unit)}</dd></div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

function NutrientDetail({
  nutrient,
  compareFoods,
  onToggleCompare,
  onClearCompare,
}: {
  nutrient: NutritionNutrient;
  compareFoods: FoodSource[];
  onToggleCompare: (food: FoodSource) => void;
  onClearCompare: () => void;
}) {
  const [showMoreSources, setShowMoreSources] = useState(false);
  const visibleFoods = showMoreSources ? nutrient.foods : nutrient.foods.slice(0, 10);
  const canReveal = nutrient.foods.length > 10;

  return (
    <article className="nutrition-detail">
      <div className="nutrition-detail-heading">
        <div>
          <span className="nutrition-badge">{nutrient.group}</span>
          <h2>{nutrient.name}</h2>
        </div>
        <a className="nutrition-source-link" href={nutrient.sourceUrl} target="_blank" rel="noreferrer">
          {nutrient.sourceTitle}
        </a>
      </div>
      <p className="nutrition-purpose">{nutrient.purpose}</p>

      <section className="nutrition-reference" aria-label={`Daily reference for ${nutrient.name}`}>
        <div className="nutrition-section-heading">
          <div>
            <span className="nutrition-overline">US adult reference</span>
            <h3>Daily intake guide</h3>
          </div>
          <a href={nutrient.sourceUrl} target="_blank" rel="noreferrer">Source</a>
        </div>
        <div className="nutrition-reference-grid">
          <div><span>Men</span><strong>{nutrient.maleReference}</strong></div>
          <div><span>Women</span><strong>{nutrient.femaleReference}</strong></div>
          <div><span>{nutrient.referenceKind === 'AMDR' ? 'Upper level' : 'Tolerable upper intake level'}</span><strong>{nutrient.upperLimit}</strong></div>
        </div>
        <p>{nutrient.referenceNote} These are population reference values, not personalized advice. Pregnancy, lactation, age, health conditions, and medications can change needs.</p>
      </section>

      <div className="nutrition-effects">
        <section>
          <h3><span className="nutrition-effect-mark">−</span> If intake is too low</h3>
          <p>{nutrient.deficiency}</p>
        </section>
        <section>
          <h3><span className="nutrition-effect-mark nutrition-effect-high">+</span> If intake is too high</h3>
          <p>{nutrient.excess}</p>
        </section>
      </div>

      <section className="nutrition-foods" aria-label={`${nutrient.name} food sources`}>
        <div className="nutrition-section-heading">
          <div>
            <span className="nutrition-overline">Food sources</span>
            <h3>{nutrient.foods.length ? `${nutrient.foods.length} listed sources` : 'Source data unavailable'}</h3>
          </div>
          {canReveal && (
            <button type="button" className="nutrition-text-button" onClick={() => setShowMoreSources((value) => !value)}>
              {showMoreSources ? 'Show top 10' : `Show ${nutrient.foods.length} sources`}
              <ChevronDown size={18} className={showMoreSources ? 'nutrition-chevron-up' : ''} />
            </button>
          )}
        </div>
        <p className="nutrition-food-note">{nutrient.foodNote}</p>
        {nutrient.foods.length > 0 ? (
          <div className="nutrition-food-table-wrap">
            <table className="nutrition-food-table" aria-label={`${nutrient.name} food sources`}>
              <thead><tr><th scope="col">Food</th><th scope="col">Serving</th><th scope="col">Per 100 g</th><th scope="col">Compare</th></tr></thead>
              <tbody>
                {visibleFoods.map((food, index) => {
                  const selected = compareFoods.some((item) => item === food);
                  return (
                    <tr key={`${food.food}-${food.fdcId ?? index}`}>
                      <th scope="row"><span>{food.food}</span><small>{food.category}</small></th>
                      <td>{food.servingText ? `${amount(food.servingAmount, nutrient.unit)} / ${food.servingText}` : amount(food.servingAmount, nutrient.unit)}</td>
                      <td>{amount(food.per100g, nutrient.unit)}</td>
                      <td>
                        <button
                          type="button"
                          className={`nutrition-compare-toggle${selected ? ' selected' : ''}`}
                          aria-label={`${selected ? 'Remove' : 'Add'} ${food.food} ${selected ? 'from' : 'to'} comparison`}
                          aria-pressed={selected}
                          onClick={() => onToggleCompare(food)}
                        >
                          {selected ? <Check size={16} /> : '+'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="nutrition-no-data">No comparable food measurements are published in the selected reference sources. We do not estimate missing values.</p>
        )}
      </section>

      <FoodComparison foods={compareFoods} unit={nutrient.unit} onClear={onClearCompare} />
    </article>
  );
}

export function NutritionExplorer() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<NutrientFilter>('All');
  const [selectedId, setSelectedId] = useState(nutritionNutrients[0]?.id ?? '');
  const [compareSelection, setCompareSelection] = useState<FoodSource[]>([]);
  const [studyIndex, setStudyIndex] = useState(0);
  const [showStudyAnswer, setShowStudyAnswer] = useState(false);

  const matchingConditions = useMemo(() => findNutritionConditions(query), [query]);
  const filteredNutrients = useMemo(() => searchNutritionNutrients(query, filter), [query, filter]);
  const selectedNutrient = filteredNutrients.find((nutrient) => nutrient.id === selectedId) ?? filteredNutrients[0];
  const compareFoods = selectedNutrient ? compareSelection.filter((food) => selectedNutrient.foods.includes(food)) : [];
  const currentStudyCard = studyCards[studyIndex % studyCards.length];

  function chooseNutrient(nutrient: NutritionNutrient) {
    setSelectedId(nutrient.id);
    setCompareSelection([]);
  }

  function chooseCondition(nutrient: NutritionNutrient) {
    setFilter('All');
    chooseNutrient(nutrient);
  }

  function toggleCompare(food: FoodSource) {
    setCompareSelection((current) => {
      if (current.includes(food)) return current.filter((item) => item !== food);
      if (current.length >= 2) return current;
      return [...current, food];
    });
  }

  return (
    <div className="nutrition-explorer">
      <div className="nutrition-search-area">
        <SearchBox value={query} onChange={setQuery} onClear={() => setQuery('')} />
        <p className="nutrition-hint">Search is local to this reference. Condition matches show only curated nutrient consequences, not diagnoses.</p>
      </div>

      {query.trim() && matchingConditions.length > 0 && (
        <section className="nutrition-condition-results" aria-label="Condition search results" aria-live="polite">
          <div className="nutrition-section-heading">
            <div>
              <span className="nutrition-overline">Condition lookup</span>
              <h3>Documented deficiency or excess links</h3>
            </div>
            <span>{matchingConditions.length} matches</span>
          </div>
          <ul>
            {matchingConditions.map(({ nutrient, term, direction }) => (
              <li key={`${nutrient.id}-${term}-${direction}`}>
                <span><strong>{term}</strong><small>{direction === 'deficiency' ? 'Low intake / deficiency' : 'Excess intake'}</small></span>
                <button type="button" onClick={() => chooseCondition(nutrient)}>{nutrient.name}</button>
              </li>
            ))}
          </ul>
          <p>A listed link does not mean the nutrient is the only cause. Symptoms and conditions need evaluation by a qualified professional.</p>
        </section>
      )}

      <div className="nutrition-browser">
        <aside className="nutrition-sidebar" aria-label="Nutrient browser">
          <div className="nutrition-filter-list" role="group" aria-label="Filter by nutrient type">
            {nutrientFilters.map((item) => (
              <button
                type="button"
                key={item}
                className={filter === item ? 'active' : ''}
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item === 'All' ? 'All nutrients' : `${item}s`}
              </button>
            ))}
          </div>
          <p className="nutrition-list-count">{filteredNutrients.length} nutrients</p>
          <div className="nutrition-nutrient-list">
            {filteredNutrients.map((nutrient) => (
              <button
                type="button"
                key={nutrient.id}
                className={selectedNutrient?.id === nutrient.id ? 'active' : ''}
                onClick={() => chooseNutrient(nutrient)}
              >
                <span>{nutrient.shortName}</span>
                <small>{nutrient.group}</small>
              </button>
            ))}
            {filteredNutrients.length === 0 && <p className="nutrition-empty">No nutrients match. Try a nutrient, food, symptom, or condition.</p>}
          </div>
        </aside>

        <div className="nutrition-content">
          {selectedNutrient ? (
            <NutrientDetail
              key={selectedNutrient.id}
              nutrient={selectedNutrient}
              compareFoods={compareFoods}
              onToggleCompare={toggleCompare}
              onClearCompare={() => setCompareSelection([])}
            />
          ) : <p className="nutrition-empty nutrition-no-match">No matching nutrient to display.</p>}
        </div>
      </div>

      <section className="nutrition-study" aria-label="Study cards">
        <div className="nutrition-study-icon"><Sparkles size={20} /></div>
        <div className="nutrition-study-content">
          <span className="nutrition-overline">Quick study</span>
          <h3>{currentStudyCard.question}</h3>
          {showStudyAnswer && <p>{currentStudyCard.answer}</p>}
          <div className="nutrition-study-actions">
            <button type="button" className="nutrition-study-primary" onClick={() => setShowStudyAnswer((value) => !value)}>
              {showStudyAnswer ? 'Hide answer' : 'Reveal answer'}
            </button>
            <button
              type="button"
              className="nutrition-text-button"
              onClick={() => { setStudyIndex((index) => (index + 1) % studyCards.length); setShowStudyAnswer(false); }}
            >
              Next card
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function SearchBox({ value, onChange, onClear }: { value: string; onChange: (value: string) => void; onClear: () => void }) {
  return (
    <label className="nutrition-search">
      <Search size={20} aria-hidden="true" />
      <span className="visually-hidden">Search nutrients, foods, or conditions</span>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Try “iron”, “spinach”, “scurvy”, or “goiter”"
      />
      {value && <button type="button" onClick={onClear} aria-label="Clear search">Clear</button>}
    </label>
  );
}
