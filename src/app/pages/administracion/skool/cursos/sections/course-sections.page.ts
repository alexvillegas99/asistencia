// src/app/admin/skool/sections/course-sections.page.ts
import { Component, computed, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  CdkDragDrop,
  DragDropModule,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import { ToastService } from '../../../../../shared/ui/toast.service';
import {
  SectionAdminService,
  SkoolSection,
  SectionStatus,
} from './sections.service';

@Component({
  selector: 'app-course-sections',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, DragDropModule],
  templateUrl: './course-sections.page.html',
})
export class CourseSectionsPage {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private svc = inject(SectionAdminService);
  private toast = inject(ToastService);

  courseId : string | null = null;
  loading = signal(false);
  savingOrder = signal(false);
  items = signal<SkoolSection[]>([]);
  q = signal(''); // filtro simple por texto
  dirtyOrder = signal(false);

  // Modal states
  showModal = signal(false);
  isEditing = signal(false);
  editId = signal<string | null>(null);
  form = signal<{ title: string; summary: string; status: SectionStatus }>({
    title: '',
    summary: '',
    status: 'draft',
  });

  filtered = computed(() => {
    const term = this.q().trim().toLowerCase();
    if (!term) return this.items();
    return this.items().filter(
      (s) =>
        s.title.toLowerCase().includes(term) ||
        (s.summary ?? '').toLowerCase().includes(term)
    );
  });

  constructor() {
    effect(() => {
      const id = this.route.snapshot.paramMap.get('courseId') || '';
      console.log('CourseSectionsPage for courseId', id);
      this.courseId = id;

      this.reload();
    });
  }

  reload() {
    console.log('Reloading sections...', this.courseId);
    if (!this.courseId) return;
    console.log('Loading sections for courseId', this.courseId);
 //   this.loading.set(true);
    this.svc.listByCourse(this.courseId).subscribe({
      next: (rows) => {
        console.log('Loaded sections:', rows);
        // ordenar por sortIndex por si acaso
        rows.sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
        this.items.set(rows);
        this.dirtyOrder.set(false);
      },
      error: (e) => this.toast.error('Error cargando secciones'),
      complete: () => this.loading.set(false),
    });
  }

  backToCourse() {
    this.router.navigate(['/skool/cursos']);
  }

  // --- Crear / Editar
  openCreate() {
    this.isEditing.set(false);
    this.editId.set(null);
    this.form.set({ title: '', summary: '', status: 'draft' });
    this.showModal.set(true);
  }

  openEdit(s: SkoolSection) {
    this.isEditing.set(true);
    this.editId.set(s._id);
    this.form.set({
      title: s.title ?? '',
      summary: s.summary ?? '',
      status: s.status ?? 'draft',
    });
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  saveForm() {
    const f = this.form();
    if (!f.title?.trim()) {
     this.toast.error('El título es obligatorio');
      return;
    }
    if (this.isEditing() && this.editId()) {
      this.svc.update(this.editId()!, { ...f }).subscribe({
        next: () => {
          this.toast.success('Sección actualizada');
          this.closeModal();
          this.reload();
        },
        error: () => this.toast.error('No se pudo actualizar'),
      });
    } else {
      this.svc.create(this.courseId!, { ...f }).subscribe({
        next: () => {
          this.toast.success('Sección creada');
          this.closeModal();
          this.reload();
        },
        error: () => this.toast.error('No se pudo crear'),
      });
    }
  }

  // --- Eliminar
  remove(id: string) {
    if (!confirm('¿Eliminar esta sección? Si tiene lecciones no se eliminará.'))
      return;
    this.svc.remove(id).subscribe({
      next: (r) => {
        if (r.ok) {
          this.toast.success('Sección eliminada');
          this.reload();
        } else {

          this.toast.error(
            r.error || 'No se pudo eliminar (puede tener lecciones)'
          );
        }
      },
      error: () => this.toast.error('Error al eliminar'),
    });
  }

  // --- Reordenar (drag-drop)
  drop(ev: CdkDragDrop<SkoolSection[]>) {
    const arr = [...this.items()];
    moveItemInArray(arr, ev.previousIndex, ev.currentIndex);
    // reindex localmente para vista
    arr.forEach((s, i) => (s.sortIndex = i));
    this.items.set(arr);
    this.dirtyOrder.set(true);
  }

  saveOrder() {
    const ids = this.items().map((s) => s._id);
    this.savingOrder.set(true);
    this.svc.reorder(this.courseId!, ids).subscribe({
      next: (rows) => {
        rows.sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
        this.items.set(rows);
        this.toast.success('Orden guardado');
        this.dirtyOrder.set(false);
      },
      error: () => this.toast.error('No se pudo guardar el orden'),
      complete: () => this.savingOrder.set(false),
    });
  }

  // (Opcional) Ir a lecciones de una sección
  openLessons(sectionId: string) {
    this.router.navigate([
      '/skool/cursos',
      this.courseId,
      'secciones',
      sectionId,
      'lecciones',
    ]);
  }
}
