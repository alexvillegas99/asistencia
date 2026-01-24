import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import Swal from 'sweetalert2'; // 🚀 Import SweetAlert2
import { QuizService } from './quiz.service';
import { SkoolQuestion, SkoolQuiz, QType } from './models';
import { MathjaxDirective } from '../../../../../../../core/directives/mathjax.directive';
import { Router } from '@angular/router';
type UiState = 'idle' | 'loading' | 'no_quiz' | 'ready' | 'error';
type QuizStatus = 'draft' | 'published';

interface QuizMeta {
  title: string;
  passMark: number;
  maxAttempts: number;
  status: QuizStatus;
}

@Component({
  selector: 'app-lesson-quiz-admin',
  standalone: true,
  imports: [CommonModule, FormsModule,MathjaxDirective],
  templateUrl: './lesson-quiz-admin.component.html',
})
export class LessonQuizAdminComponent implements OnInit {
  private svc = inject(QuizService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  lessonId!: string;
  state = signal<UiState>('idle');
  errorMsg = signal('');
  quiz = signal<SkoolQuiz | null>(null);
  questions = signal<SkoolQuestion[]>([]);

  meta = signal<QuizMeta>({
    title: 'Cuestionario',
    passMark: 70,
    maxAttempts: 1,
    status: 'draft',
  });

  // === form pregunta ===
  qType = signal<QType>('single');
  qText = signal('');
  qPoints = signal(1);
  qCategory = signal('');
  qRender: 'plain' | 'markdown+latex' = 'plain';
  qOptions = signal<string[]>(['', '']);
  qCorrect = signal<Set<number>>(new Set());
  qAcceptable = signal<string[]>([]);
  editingId: string | null = null;
courseId!: string;
sectionId!: string;
ngOnInit(): void {
  this.route.paramMap.subscribe((params) => {
    const id = params.get('lessonId');
  });

  // Captura robusta de params desde toda la jerarquía:
  const allParams: Record<string, any> = {};
  this.route.pathFromRoot.forEach(r => {
    Object.assign(allParams, r.snapshot.params);
  });

  this.courseId = allParams['courseId'];
  this.sectionId = allParams['sectionId'];
  this.lessonId  = allParams['lessonId'];

  if (this.lessonId) {
    this.load();
  } else {
    this.state.set('error');
    this.errorMsg.set('No se encontró el parámetro lessonId en la ruta');
  }
}
goBack() {
  if (this.courseId && this.sectionId) {
    // Con HashLocationStrategy esto terminará en #/skool/cursos/.../lecciones
    this.router.navigate([
      '/skool',
      'cursos',
      this.courseId,
      'secciones',
      this.sectionId,
      'lecciones',
    ]);
  } else {
    // Fallback por si no están los params
    window.history.back();
  }
}

  // === Helpers ===
  toNumber(v: any) {
    return Number(v ?? 0) || 0;
  }
  updateMeta<K extends keyof QuizMeta>(key: K, val: QuizMeta[K]) {
    this.meta.set({ ...this.meta(), [key]: val });
  }

  // === Notificaciones ===
  private toast = Swal.mixin({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
    background: '#f0f9ff',
    color: '#075985',
  });

  private successToast(msg: string) {
    this.toast.fire({ icon: 'success', title: msg });
  }
  private errorAlert(msg: string) {
    Swal.fire({
      icon: 'error',
      title: 'Ocurrió un error',
      text: msg,
      confirmButtonColor: '#ef4444',
    });
  }
  private confirmAlert(msg: string) {
    return Swal.fire({
      title: msg,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, continuar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#6b7280',
    });
  }

  // === Carga de quiz ===
  load() {
    this.state.set('loading');
    this.errorMsg.set('');
    this.svc.getByLesson(this.lessonId).subscribe({
      next: (q) => {
        if (!q) return this.state.set('no_quiz');
        this.quiz.set(q);
        this.meta.set({
          title: q.title,
          passMark: q.passMark,
          maxAttempts: q.maxAttempts,
          status: q.status as QuizStatus,
        });
        this.svc.listQuestions(q._id).subscribe({
          next: (rows) => {
            console.log('Preguntas cargadas:', rows);
            this.questions.set(rows || []);
            this.state.set('ready');
          },
          error: (e) => this.handleErr(e),
        });
      },
      error: (e) => this.handleErr(e),
    });
  }

  createQuiz() {
    const m = this.meta();
    this.svc.create({ lessonId: this.lessonId, ...m }).subscribe({
      next: () => {
        this.successToast('Quiz creado correctamente');
        this.load();
      },
      error: (e) => this.handleErr(e),
    });
  }

  saveMeta() {
    const q = this.quiz();
    if (!q) return;
    const m = this.meta();
    this.svc.updateQuiz(q._id, m).subscribe({
      next: (upd) => {
        this.quiz.set(upd);
        this.successToast('Configuración actualizada');
      },
      error: (e) => this.handleErr(e),
    });
  }

  // === UI ===
  setType(t: QType) {
    this.qType.set(t);
    if (t === 'boolean') this.qOptions.set(['Falso', 'Verdadero']);
    else if (t === 'shorttext') this.qOptions.set([]);
    else if (this.qOptions().length < 2) this.qOptions.set(['', '']);
    this.qCorrect.set(new Set());
  }

  onEditOption(i: number, val: string) {
    const arr = [...this.qOptions()];
    arr[i] = val;
    this.qOptions.set(arr);
  }

  onEditAcceptable(i: number, val: string) {
    const arr = [...this.qAcceptable()];
    arr[i] = val;
    this.qAcceptable.set(arr);
  }

  addOption() {
    this.qOptions.set([...this.qOptions(), '']);
  }
  removeOption(i: number) {
    const arr = [...this.qOptions()];
    arr.splice(i, 1);
    this.qOptions.set(arr);
  }

  addAcceptable() {
    this.qAcceptable.set([...this.qAcceptable(), '']);
  }
  removeAcceptable(i: number) {
    const arr = [...this.qAcceptable()];
    arr.splice(i, 1);
    this.qAcceptable.set(arr);
  }

  toggleCorrect(i: number, checked: boolean, mode: QType) {
    const corr = new Set(this.qCorrect());
    if (mode === 'single' || mode === 'boolean') {
      corr.clear();
      if (checked) corr.add(i);
    } else {
      checked ? corr.add(i) : corr.delete(i);
    }
    this.qCorrect.set(corr);
  }

  getChecked(e: Event) {
    return (e.target as HTMLInputElement)?.checked ?? false;
  }

  trackByIndex(index: number) {
    return index;
  }

// === CRUD preguntas ===
async addQuestion() {
  const quiz = this.quiz();
  if (!quiz) return;

  const type = this.qType();
  const text = (this.qText() || '').trim();
  if (!text) return this.errorAlert('La pregunta necesita un enunciado.');

  if (type !== 'shorttext') {
    const options = this.qOptions().filter((o) => o.trim().length > 0);
    if (options.length < 2 && type !== 'boolean')
      return this.errorAlert('Agrega al menos 2 opciones.');
    const correct = Array.from(this.qCorrect());
    if (type === 'single' || type === 'boolean') {
      if (correct.length !== 1)
        return this.errorAlert('Debes marcar exactamente 1 opción como correcta.');
    }
    if (type === 'multiple' && correct.length < 1)
      return this.errorAlert('Debes marcar al menos 1 opción correcta.');
  }

  if (type === 'shorttext') {
    const answers = this.qAcceptable().map((a) => a.trim()).filter((a) => a);
    if (answers.length === 0)
      return this.errorAlert('Agrega al menos una respuesta aceptable.');
  }

  // ✅ Envolver en $$...$$ si es markdown+latex
  const wrapLatex = (s: string) => {
    if (!s) return s;
    const t = s.trim();
    if (t.startsWith('$$') || t.startsWith('\\[') || t.startsWith('$')) return t;
    return `$$${t}$$`;
  };

  const dto: any = {
    text: this.qRender === 'markdown+latex' ? wrapLatex(text) : text,
    type,
    points: this.qPoints(),
    category: this.qCategory(),
    renderMode: this.qRender,
  };

  if (type === 'shorttext') {
    dto.acceptableAnswers =
      this.qRender === 'markdown+latex'
        ? this.qAcceptable().map((a) => wrapLatex(a))
        : this.qAcceptable();
  } else {
    dto.options =
      this.qRender === 'markdown+latex'
        ? this.qOptions().map((o) => wrapLatex(o))
        : this.qOptions();
    dto.correctIndexes = Array.from(this.qCorrect());
  }

  this.svc.addQuestion(quiz._id, dto).subscribe({
    next: (created) => {
      this.questions.set([...this.questions(), created]);
      this.successToast('Pregunta agregada correctamente');
      this.resetForm();
    },
    error: (e) => this.handleErr(e),
  });
}

async editQuestion(q: SkoolQuestion) {
  const result = await this.confirmAlert('¿Deseas editar esta pregunta?');
  if (!result.isConfirmed) return;

  this.editingId = q._id;
  this.qText.set(q.text);
  this.qType.set(q.type);
  this.qPoints.set(q.points);
  this.qCategory.set(q.category || '');
  this.qRender = q.renderMode || 'plain';

  // ✅ Si el texto, opciones o respuestas vienen con $$...$$, los limpiamos para editar fácilmente
  const stripLatex = (s: string) =>
    s?.trim().replace(/^\$\$|^\$|\\\[|\\\]|\$\$$|\$$/g, '').trim();

  if (q.type === 'shorttext') {
    const cleanAnswers = (q.acceptableAnswers || []).map((a) => stripLatex(a));
    this.qAcceptable.set(cleanAnswers);
  } else {
    const cleanOpts = (q.options || []).map((o) => stripLatex(o));
    this.qOptions.set(cleanOpts);
    this.qCorrect.set(new Set(q.correctIndexes || []));
  }

  // ✅ Si es renderMode markdown+latex, el texto también se limpia para mostrar sin delimitadores
  this.qText.set(this.qRender === 'markdown+latex' ? stripLatex(q.text) : q.text);
}


  async saveEditedQuestion() {
    if (!this.editingId) return;
    const confirm = await this.confirmAlert('¿Guardar los cambios realizados?');
    if (!confirm.isConfirmed) return;

    const type = this.qType();
    const text = (this.qText() || '').trim();
    if (!text) return this.errorAlert('La pregunta necesita un enunciado.');

    if (type !== 'shorttext') {
      const options = this.qOptions().filter((o) => o.trim().length > 0);
      if (options.length < 2 && type !== 'boolean')
        return this.errorAlert('Agrega al menos 2 opciones.');
      const correct = Array.from(this.qCorrect());
      if (type === 'single' || type === 'boolean') {
        if (correct.length !== 1)
          return this.errorAlert('Debes marcar exactamente 1 opción correcta.');
      }
      if (type === 'multiple' && correct.length < 1)
        return this.errorAlert('Debes marcar al menos 1 opción correcta.');
    }

    if (type === 'shorttext') {
      const answers = this.qAcceptable().map((a) => a.trim()).filter((a) => a);
      if (answers.length === 0)
        return this.errorAlert('Agrega al menos una respuesta aceptable.');
    }

    const dto: any = {
      text,
      type,
      points: this.qPoints(),
      category: this.qCategory(),
      renderMode: this.qRender,
    };
    if (type === 'shorttext') dto.acceptableAnswers = this.qAcceptable();
    else {
      dto.options = this.qOptions();
      dto.correctIndexes = Array.from(this.qCorrect());
    }

    this.svc.updateQuestion(this.editingId, dto).subscribe({
      next: (upd) => {
        this.questions.set(
          this.questions().map((q) => (q._id === this.editingId ? upd : q)),
        );
        this.editingId = null;
        this.successToast('Cambios guardados');
        this.resetForm();
      },
      error: (e) => this.handleErr(e),
    });
  }

  async deleteQuestion(q: SkoolQuestion) {
    const confirm = await this.confirmAlert('¿Eliminar esta pregunta?');
    if (!confirm.isConfirmed) return;

    this.svc.deleteQuestion(q._id).subscribe({
      next: () => {
        this.questions.set(this.questions().filter((x) => x._id !== q._id));
        this.successToast('Pregunta eliminada');
      },
      error: (e) => this.handleErr(e),
    });
  }

  resetForm() {
    this.qText.set('');
    this.qType.set('single');
    this.qPoints.set(1);
    this.qCategory.set('');
    this.qRender = 'plain';
    this.qOptions.set(['', '']);
    this.qCorrect.set(new Set());
    this.qAcceptable.set([]);
  }

  private handleErr(e: any) {
    console.error(e);
    this.errorAlert(String(e?.message || 'Error desconocido'));
  }


}
function ensureLatexDelimiters(text: string): string {
  if (!text) return text;
  const trimmed = text.trim();
  // Si ya tiene $$ o \[ delimitadores, no hacer nada
  if (
    trimmed.startsWith('$$') ||
    trimmed.startsWith('\\[') ||
    trimmed.startsWith('$') && trimmed.endsWith('$')
  ) return trimmed;

  // Si contiene símbolos LaTeX comunes, envolver en $$
  if (/\\frac|\\sum|\\sqrt|\\int|\\pm|\\alpha|\\beta|\\gamma|\\theta/.test(trimmed)) {
    return `$$${trimmed}$$`;
  }

  return trimmed;
}
