'use client';

import { useMemo, useState } from 'react';
import { BookOpenCheck, Check, ChevronDown, FlaskConical, Search, Sparkles } from 'lucide-react';
import {
  findNutritionConditions,
  nutritionNutrients,
  nutritionReferences,
  searchNutritionNutrients,
  studyCards,
  type FoodSource,
  type NutritionNutrient,
} from '@/lib/nutrition';

type NutrientFilter = 'All' | 'Macronutrient' | 'Essential amino acid' | 'Vitamin' | 'Vitamin-like nutrient' | 'Mineral';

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
          <span className="nutrition-overline">SIDE BY SIDE</span>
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
            <span className="nutrition-overline">US ADULT REFERENCE</span>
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
            <span className="nutrition-overline">FOOD SOURCES</span>
            <h3>{nutrient.foods.length ? `${nutrient.foods.length} listed sources` : 'Source data unavailable'}</h3>
          </div>
          {canReveal && (
            <button type="button" className="nutrition-text-button" onClick={() => setShowMoreSources((value) => !value)}>
              {showMoreSources ? 'Show top 10' : `Show ${nutrient.foods.length} sources`}
              <ChevronDown size={15} className={showMoreSources ? 'nutrition-chevron-up' : ''} />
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
                          {selected ? <Check size={14} /> : '+'}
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

export function NutritionLearningModule() {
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
    <div className="nutrition-module">
      <div className="nutrition-intro">
        <div className="nutrition-intro-icon"><BookOpenCheck size={21} /></div>
        <div>
          <span className="nutrition-overline">STUDY REFERENCE</span>
          <h2>Explore nutrients, food sources, and reference intakes.</h2>
          <p>Search a nutrient, food, or condition; compare practical servings; and review deficiency and excess notes with cited sources.</p>
        </div>
      </div>

      <div className="nutrition-search-area">
        <label className="nutrition-search">
          <Search size={18} aria-hidden="true" />
          <span className="visually-hidden">Search nutrients, foods, or conditions</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try “iron”, “spinach”, “scurvy”, or “goiter”"
          />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search">Clear</button>}
        </label>
        <p>Search is local to this reference. Condition matches show only curated nutrient consequences, not diagnoses.</p>
      </div>

      {query.trim() && matchingConditions.length > 0 && (
        <section className="nutrition-condition-results" aria-label="Condition search results" aria-live="polite">
          <div className="nutrition-section-heading">
            <div>
              <span className="nutrition-overline">CONDITION LOOKUP</span>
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
            {(['All', 'Macronutrient', 'Essential amino acid', 'Vitamin', 'Vitamin-like nutrient', 'Mineral'] as const).map((item) => (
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
                className={selectedNutrient.id === nutrient.id ? 'active' : ''}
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
        <div className="nutrition-study-icon"><Sparkles size={18} /></div>
        <div className="nutrition-study-content">
          <span className="nutrition-overline">QUICK STUDY</span>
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

      <section className="nutrition-sources" aria-label="Data and safety notes">
        <div className="nutrition-source-heading"><FlaskConical size={17} /><strong>Sources and how to use this guide</strong></div>
        <p>Daily values are US adult DRIs. Most food amounts come from USDA FoodData Central’s SR Legacy release (April 2018). That release does not report usable values for chloride, iodine, chromium, biotin, or molybdenum; the latter four use cited NIH ODS or USDA per-serving references, while chloride examples are qualitative and unquantified. Values vary by variety, brand, growing conditions, and preparation.</p>
        <p>This learning tool is not medical advice, a diagnostic tool, or a personalized meal plan. Daily reference values vary by age, sex, pregnancy/lactation, and health; ask a qualified clinician for personal guidance.</p>
        <ul>
          <li><a href={nutritionReferences.usdaFoodDataCentral.url} target="_blank" rel="noreferrer">{nutritionReferences.usdaFoodDataCentral.label}</a></li>
          <li><a href={nutritionReferences.iodineDatabase.url} target="_blank" rel="noreferrer">{nutritionReferences.iodineDatabase.label}</a></li>
          <li><a href={nutritionReferences.chromiumFactSheet.url} target="_blank" rel="noreferrer">{nutritionReferences.chromiumFactSheet.label}</a></li>
          <li><a href={nutritionReferences.biotinFactSheet.url} target="_blank" rel="noreferrer">{nutritionReferences.biotinFactSheet.label}</a></li>
          <li><a href={nutritionReferences.molybdenumFactSheet.url} target="_blank" rel="noreferrer">{nutritionReferences.molybdenumFactSheet.label}</a></li>
          <li><a href={nutritionReferences.chlorideReference.url} target="_blank" rel="noreferrer">{nutritionReferences.chlorideReference.label}</a></li>
        </ul>
      </section>
    </div>
  );
}
