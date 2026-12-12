'use client';

import { useMemo, useState } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { nutritionNutrients } from '@/lib/nutrition';
import { buildQuizQuestion } from '@/lib/nutrition-planner';
import { formatAmount, nutrientById } from './NutritionShared';

// Only nutrients where at least four foods have different values can make a fair question.
const quizTopics = nutritionNutrients.map((nutrient) => nutrient.id).filter((id) => buildQuizQuestion(id, 1) !== null);

export function NutritionQuiz() {
  const [round, setRound] = useState(1);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ correct: 0, answered: 0 });

  const topicId = quizTopics[(round * 7) % quizTopics.length];
  const question = useMemo(() => buildQuizQuestion(topicId, round), [topicId, round]);
  const nutrient = nutrientById.get(topicId);

  if (!question || !nutrient) {
    return <p className="nutrition-empty">No quiz questions are available.</p>;
  }

  const answerId = question.answerId;
  const answerOption = question.options.find((option) => option.foodId === answerId);
  const isCorrect = picked === answerId;

  function choose(foodId: string) {
    if (picked !== null) return;
    setPicked(foodId);
    setScore((current) => ({
      correct: current.correct + (foodId === answerId ? 1 : 0),
      answered: current.answered + 1,
    }));
  }

  function nextQuestion() {
    setPicked(null);
    setRound((current) => current + 1);
  }

  return (
    <div className="nutrition-quiz">
      <div className="nutrition-quiz-top">
        <p className="nutrition-quiz-score">
          <Trophy size={20} aria-hidden="true" />
          <span>{score.correct} of {score.answered} correct</span>
        </p>
        {score.answered > 0 && (
          <button type="button" className="nutrition-text-button" onClick={() => setScore({ correct: 0, answered: 0 })}>
            <RotateCcw size={16} aria-hidden="true" /> Reset score
          </button>
        )}
      </div>

      <section className="nutrition-quiz-card" aria-labelledby="nutrition-quiz-question">
        <span className="nutrition-overline">Question {round}</span>
        <h3 id="nutrition-quiz-question">Which of these foods has the most {nutrient.shortName} per 100 g?</h3>

        <ul className="nutrition-quiz-options">
          {question.options.map((option) => {
            const state =
              picked === null
                ? ''
                : option.foodId === question.answerId
                  ? 'correct'
                  : option.foodId === picked
                    ? 'wrong'
                    : 'dimmed';
            return (
              <li key={option.foodId}>
                <button type="button" className={`nutrition-quiz-option ${state}`} onClick={() => choose(option.foodId)} disabled={picked !== null}>
                  <span>{option.name}</span>
                  {picked !== null && <strong>{formatAmount(option.value, nutrient.unit)}</strong>}
                </button>
              </li>
            );
          })}
        </ul>

        <p className="nutrition-quiz-feedback" role="status">
          {picked === null
            ? ''
            : isCorrect
              ? 'Correct!'
              : `Not quite. ${answerOption?.name ?? 'The highlighted food'} has the most.`}
        </p>

        {picked !== null && (
          <div className="nutrition-quiz-reveal">
            <p>{nutrient.purpose}</p>
            <button type="button" className="nutrition-primary" onClick={nextQuestion}>Next question</button>
          </div>
        )}
      </section>
    </div>
  );
}
