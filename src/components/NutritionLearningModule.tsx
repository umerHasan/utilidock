'use client';

import { useEffect, useState, type KeyboardEvent } from 'react';
import { BookOpenCheck, FlaskConical } from 'lucide-react';
import { nutritionReferences } from '@/lib/nutrition';
import {
  PLANNER_STORAGE_KEY,
  RECIPE_STORAGE_KEY,
  addItemToPlanner,
  emptyPlanner,
  loadPlanner,
  loadRecipes,
  removeRecipeFromPlanner,
  type PlannerState,
  type PlateItem,
  type Recipe,
  type Sex,
} from '@/lib/nutrition-planner';
import { NutritionExplorer } from './NutritionExplorer';
import { NutritionFoodLibrary } from './NutritionFoodLibrary';
import { NutritionMealPlanner } from './NutritionMealPlanner';
import { NutritionQuiz } from './NutritionQuiz';
import { NutritionRecipeBuilder } from './NutritionRecipeBuilder';
import { SexToggle, dayLabels } from './NutritionShared';

type TabId = 'explore' | 'foods' | 'recipes' | 'planner' | 'quiz';

const tabs: { id: TabId; label: string }[] = [
  { id: 'explore', label: 'Explore nutrients' },
  { id: 'foods', label: 'Foods & dishes' },
  { id: 'recipes', label: 'Recipe builder' },
  { id: 'planner', label: 'Meal planner' },
  { id: 'quiz', label: 'Quiz' },
];

export function NutritionLearningModule() {
  const [tab, setTab] = useState<TabId>('explore');
  const [visited, setVisited] = useState<TabId[]>(['explore']);
  const [canPersist, setCanPersist] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [planner, setPlanner] = useState<PlannerState>(emptyPlanner);
  const [activeDay, setActiveDay] = useState(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const loadedRecipes = loadRecipes(window.localStorage.getItem(RECIPE_STORAGE_KEY));
        setRecipes(loadedRecipes);
        setPlanner(loadPlanner(window.localStorage.getItem(PLANNER_STORAGE_KEY), loadedRecipes));
        setCanPersist(true);
      } catch {
        setNotice('This browser does not allow saved data, so recipes and plans will be lost when you leave the page.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function persist(key: string, value: unknown, failure: string) {
    if (!canPersist) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      setNotice(failure);
    }
  }

  function commitPlanner(next: PlannerState) {
    setPlanner(next);
    persist(PLANNER_STORAGE_KEY, next, 'Could not save your meal plan in this browser.');
  }

  function commitRecipes(next: Recipe[]) {
    setRecipes(next);
    persist(RECIPE_STORAGE_KEY, { version: 1, recipes: next }, 'Could not save your recipes in this browser.');
  }

  function changeSex(sex: Sex) {
    commitPlanner({ ...planner, sex });
  }

  function saveRecipe(recipe: Recipe) {
    commitRecipes(
      recipes.some((item) => item.id === recipe.id)
        ? recipes.map((item) => (item.id === recipe.id ? recipe : item))
        : [...recipes, recipe],
    );
    setNotice(`Saved “${recipe.name}”.`);
  }

  function deleteRecipe(id: string) {
    const name = recipes.find((recipe) => recipe.id === id)?.name ?? 'Recipe';
    commitRecipes(recipes.filter((recipe) => recipe.id !== id));
    commitPlanner(removeRecipeFromPlanner(planner, id));
    setNotice(`Deleted “${name}” and removed it from every meal.`);
  }

  function addToDay(item: PlateItem) {
    const result = addItemToPlanner(planner, activeDay, null, item);
    if (!result.added) {
      setNotice(`The first meal on ${dayLabels[activeDay]} is full. Remove an item in the Meal planner tab.`);
      return;
    }
    commitPlanner(result.state);
    setNotice(`Added to ${dayLabels[activeDay]}. Open the Meal planner tab to adjust grams.`);
  }

  function selectTab(id: TabId) {
    setTab(id);
    setVisited((current) => (current.includes(id) ? current : [...current, id]));
  }

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    event.preventDefault();
    selectTab(tabs[next].id);
    document.getElementById(`nutrition-tab-${tabs[next].id}`)?.focus();
  }

  return (
    <div className="nutrition-module">
      <header className="nutrition-intro">
        <div className="nutrition-intro-icon"><BookOpenCheck size={24} aria-hidden="true" /></div>
        <div className="nutrition-intro-text">
          <span className="nutrition-overline">STUDY REFERENCE · WORKS OFFLINE</span>
          <h2>Explore nutrients, build dishes, and plan your week.</h2>
          <p>Every food, dish, and reference value is stored in this app. Recipes and plans are saved only in this browser.</p>
        </div>
        <div className="nutrition-intro-controls">
          <span>Daily values for adults</span>
          <SexToggle value={planner.sex} onChange={changeSex} />
        </div>
      </header>

      <div className="nutrition-tabs" role="tablist" aria-label="Nutrition sections">
        {tabs.map((item, index) => (
          <button
            key={item.id}
            id={`nutrition-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`nutrition-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={tab === item.id ? 'active' : ''}
            onClick={() => selectTab(item.id)}
            onKeyDown={(event) => handleTabKey(event, index)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <p className="nutrition-notice" role="status" aria-live="polite">{notice}</p>

      <section id="nutrition-panel-explore" role="tabpanel" aria-labelledby="nutrition-tab-explore" hidden={tab !== 'explore'}>
        <NutritionExplorer />
      </section>

      <section id="nutrition-panel-foods" role="tabpanel" aria-labelledby="nutrition-tab-foods" hidden={tab !== 'foods'}>
        {visited.includes('foods') && <NutritionFoodLibrary sex={planner.sex} dayIndex={activeDay} onAdd={addToDay} />}
      </section>

      <section id="nutrition-panel-recipes" role="tabpanel" aria-labelledby="nutrition-tab-recipes" hidden={tab !== 'recipes'}>
        {visited.includes('recipes') && (
          <NutritionRecipeBuilder
            recipes={recipes}
            sex={planner.sex}
            dayIndex={activeDay}
            onSave={saveRecipe}
            onDelete={deleteRecipe}
            onAddToDay={addToDay}
          />
        )}
      </section>

      <section id="nutrition-panel-planner" role="tabpanel" aria-labelledby="nutrition-tab-planner" hidden={tab !== 'planner'}>
        {visited.includes('planner') && (
          <NutritionMealPlanner
            planner={planner}
            setPlanner={commitPlanner}
            recipes={recipes}
            dayIndex={activeDay}
            onDayChange={setActiveDay}
            onNotice={setNotice}
          />
        )}
      </section>

      <section id="nutrition-panel-quiz" role="tabpanel" aria-labelledby="nutrition-tab-quiz" hidden={tab !== 'quiz'}>
        {visited.includes('quiz') && <NutritionQuiz />}
      </section>

      <section className="nutrition-sources" aria-label="Data and safety notes">
        <div className="nutrition-source-heading"><FlaskConical size={18} aria-hidden="true" /><strong>Sources and how to use this guide</strong></div>
        <p>Daily values are US adult DRIs. Most food amounts come from USDA FoodData Central’s SR Legacy release (April 2018). That release does not report usable values for chloride, iodine, chromium, biotin, or molybdenum; the latter four use cited NIH ODS or USDA per-serving references, while chloride examples are qualitative and unquantified. Values vary by variety, brand, growing conditions, and preparation.</p>
        <p>Dish recipes are common approximations, not exact formulas. Four daily targets (niacin, vitamin E, vitamin K, and sodium) are simplified adult values for planning, not clinical limits. This learning tool is not medical advice, a diagnostic tool, or a personalized meal plan. Ask a qualified clinician for personal guidance.</p>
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
