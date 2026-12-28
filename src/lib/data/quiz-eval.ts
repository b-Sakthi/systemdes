export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  wrongReason: string;
}

export interface QuizQuestionResult {
  questionIndex: number;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
  wrongReason: string;
}

export interface QuizEvaluationSummary {
  correctCount: number;
  totalCount: number;
  scorePercent: number;
  passed: boolean;
  results: QuizQuestionResult[];
}

export function evaluateQuizAnswers(
  questions: QuizQuestion[],
  selectedAnswers: Record<number, number>,
  passThresholdPercent = 60
): QuizEvaluationSummary {
  const totalCount = questions.length;
  let correctCount = 0;

  const results: QuizQuestionResult[] = questions.map((q, idx) => {
    const selected =
      typeof selectedAnswers[idx] === "number" ? selectedAnswers[idx] : null;
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correctCount += 1;

    return {
      questionIndex: idx,
      selectedIndex: selected,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
      wrongReason: q.wrongReason,
    };
  });

  const scorePercent =
    totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  return {
    correctCount,
    totalCount,
    scorePercent,
    passed: scorePercent >= passThresholdPercent,
    results,
  };
}
