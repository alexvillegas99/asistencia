export type QType = 'single' | 'multiple' | 'boolean' | 'shorttext';

export interface SkoolQuiz {
  _id: string;
  lessonId: string;
  title: string;
  passMark: number;              // 0..100
  maxAttempts: number;           // 0 = ilimitado
  status: 'draft' | 'published';
  categories: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SkoolQuestion {
  _id: string;
  quizId: string;
  text: string;
  type: any;
  options: string[];             // single/multiple/boolean
  correctIndexes: number[];      // índices de las correctas
  acceptableAnswers: string[];   // shorttext (normalizado)
  points: number;
  sortIndex: number;
  category?: string;
  renderMode: 'plain' | 'markdown+latex';
}

export interface SkoolAttemptAnswer {
  questionId: string;
  answerIndexes?: number[];  // single/multiple/boolean
  answerText?: string;       // shorttext
  isCorrect?: boolean;
  score?: number;
}

export interface SkoolAttempt {
  _id: string;
  quizId: string;
  userId?: string;
  externalUserId?: string;
  answers: SkoolAttemptAnswer[];
  totalScore: number;
  maxScore: number;
  status: 'in_progress' | 'submitted';
  passed: boolean;
  submittedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}
