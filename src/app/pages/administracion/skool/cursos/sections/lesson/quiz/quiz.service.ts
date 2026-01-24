import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { SkoolAttempt, SkoolAttemptAnswer, SkoolQuestion, SkoolQuiz } from './models';
import { environment } from '../../../../../../../../env/env.prod';

@Injectable({ providedIn: 'root' })
export class QuizService {
  private http = inject(HttpClient);
  // ajusta si tu API usa otro prefijo
  private base = environment.apiUrl + '/skool/quizzes';

   getByLesson(lessonId: string): Observable<SkoolQuiz | null> {
    return this.http.get<SkoolQuiz | null>(`${this.base}/by-lesson/${lessonId}`);
  }

  create(dto: any): Observable<SkoolQuiz> {
    return this.http.post<SkoolQuiz>(this.base, dto);
  }

  updateQuiz(id: string, dto: any): Observable<SkoolQuiz> {
    return this.http.patch<SkoolQuiz>(`${this.base}/${id}`, dto);
  }

  listQuestions(quizId: string): Observable<SkoolQuestion[]> {
    return this.http.get<SkoolQuestion[]>(`${this.base}/${quizId}/questions`);
  }

  addQuestion(quizId: string, dto: any): Observable<SkoolQuestion> {
    return this.http.post<SkoolQuestion>(`${this.base}/${quizId}/questions`, dto);
  }

  // 🆕 Editar pregunta
  updateQuestion(qId: string, dto: Partial<SkoolQuestion>): Observable<SkoolQuestion> {
    return this.http.patch<SkoolQuestion>(`${this.base}/questions/${qId}`, dto);
  }

  // 🗑️ Eliminar pregunta
  deleteQuestion(qId: string): Observable<{ deleted: boolean }> {
    return this.http.delete<{ deleted: boolean }>(`${this.base}/questions/${qId}`);
  }


}
