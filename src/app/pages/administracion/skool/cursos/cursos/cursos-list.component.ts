// src/app/pages/administracion/skool/cursos/cursos-list.component.ts
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpParams } from '@angular/common/http';
import { finalize } from 'rxjs/operators';
import Swal from 'sweetalert2';

import { CourseVisibility, CourseStatus, CursoAdminService, Curso } from '../curso-admin.service';
import { environment } from '../../../../../../env/env.prod';
import { ToastService } from '../../../../../shared/ui/toast.service';

type Id = string;

interface CommunityOption {
  _id: Id;
  name: string;
  slug: string;
}

interface CursoForm {
  id?: Id;
  communityId?: Id;

  title: string;
  slug: string;
  category?: string;
  description?: string;

  visibility: CourseVisibility;
  status: CourseStatus;

  // portada
  coverMediaId?: Id | null;
  coverUrl?: string | null;
  coverImageBase64?: string | null;
  coverImageContentType?: string | null;
}

@Component({
  selector: 'app-cursos-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './cursos-list.component.html',
})
export class CursosListComponent {
  private http = inject(HttpClient);
  private svc = inject(CursoAdminService);
  private toast = inject(ToastService);
  // filtros básicos
  q = '';
  status = signal<'' | CourseStatus>('');
  visibility = signal<'' | CourseVisibility>('');
  sort = signal('-createdAt');
  communityFilter = signal<Id | ''>('');

  // datos
  items = signal<Curso[]>([]);
  total = signal(0);
  page = signal(1);
  limit = 12;
  loading = signal(false);

  // comunidades para filtro y modal
  communityOptions = signal<CommunityOption[]>([]);

  // modal
  modalOpen = signal(false);
  isEdit = signal(false);
  form = signal<CursoForm>(this.emptyForm());

  private _searchTimer?: any;

  ngOnInit() {
    this.loadCommunities();
    this.reload();
  }

  // ================= SweetAlert helpers =================
  private async swalSuccess(title: string, text?: string) {
    await Swal.fire({ icon: 'success', title, text, confirmButtonText: 'OK' });
  }
  private async swalError(title: string, text?: string) {
    await Swal.fire({ icon: 'error', title, text, confirmButtonText: 'OK' });
  }
  private async swalWarn(title: string, text?: string) {
    await Swal.fire({ icon: 'warning', title, text, confirmButtonText: 'Entendido' });
  }
  private async swalConfirm(title: string, text?: string, confirmText = 'Sí', cancelText = 'Cancelar') {
    const { isConfirmed } = await Swal.fire({
      icon: 'question',
      title,
      text,
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: cancelText,
      reverseButtons: true,
    });
    return isConfirmed;
  }

  // ================= helpers =================
  private emptyForm(): CursoForm {
    return {
      title: '',
      slug: '',
      category: '',
      description: '',
      visibility: 'private',
      status: 'draft',
      communityId: undefined,
      coverMediaId: null,
      coverUrl: null,
      coverImageBase64: null,
      coverImageContentType: null,
    };
  }

  private slugify(v: string) {
    return (v || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  onSearchChange(_: string) {
    this.page.set(1);
    if (this._searchTimer) clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => this.reload(), 250);
  }

  // ================= data =================
  private loadCommunities() {
    const params = new HttpParams().set('status', 'active').set('limit', '200');
    this.http
      .get<{ items: any[]; total: number }>(`${environment.apiUrl}/skool/communities`, { params })
      .subscribe({
        next: (r) => {
          const items = Array.isArray(r?.items) ? r.items : [];
          this.communityOptions.set(
            items.map((x) => ({ _id: x._id ?? x.id, name: x.name, slug: x.slug }))
          );
        },
        error: () => this.swalError('Error', 'No se pudieron cargar comunidades'),
      });
  }

  reload() {
    this.loading.set(true);
    this.svc
      .list({
        q: this.q?.trim() || undefined,
        communityId: this.communityFilter() || undefined,
        visibility: this.visibility() || undefined,
        status: this.status() || undefined,
        sort: this.sort(),
        page: this.page(),
        limit: this.limit,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (r) => {
          this.items.set(r.items);
          this.total.set(r.total);
        },
        error: () => this.swalError('Error', 'No se pudieron cargar los cursos'),
      });
  }

  clear() {
    this.q = '';
    this.status.set('');
    this.visibility.set('');
    this.sort.set('-createdAt');
    this.communityFilter.set('');
    this.page.set(1);
    this.reload();
  }

  nextPage() {
    if (this.page() * this.limit >= this.total()) return;
    this.page.update((p) => p + 1);
    this.reload();
  }
  prevPage() {
    if (this.page() === 1) return;
    this.page.update((p) => p - 1);
    this.reload();
  }

  // ================= fila =================


  async remove(c: Curso) {
    const ok = await this.swalConfirm('Eliminar curso', `¿Seguro que deseas eliminar "${c.title}"?`);
    if (!ok) return;

    this.svc.remove(c.id).subscribe({
      next: async () => {
        await this.swalSuccess('Eliminado', 'El curso se eliminó correctamente');
        this.reload();
      },
      error: () => this.swalError('Error', 'No se pudo eliminar'),
    });
  }

  // ================= modal =================
  openCreate() {
    this.isEdit.set(false);
    const f = this.emptyForm();
    f.communityId = (this.communityFilter() || undefined) as any; // si hay filtro, úsalo
    this.form.set(f);
    this.modalOpen.set(true);
  }

  openEdit(c: any) {
    this.isEdit.set(true);
    this.form.set({
      id: c.id,
      communityId: typeof c.communityId === 'object' ? c.communityId?._id : c.communityId,
      title: c.title,
      slug: c.slug,
      category: c.category || '',
      description: c.description || '',
      visibility: c.visibility || 'private',
      status: c.status || 'draft',
      coverMediaId:
        typeof c.coverMediaId === 'object' ? c.coverMediaId?._id : c.coverMediaId ?? null,
      coverUrl: typeof c.coverMediaId === 'object' ? c.coverMediaId?.url : c.coverUrl ?? null,
      coverImageBase64: null,
      coverImageContentType: null,
    });
    this.modalOpen.set(true);
  }

  closeModal() {
    this.modalOpen.set(false);
  }

  onTitleInput() {
    const f = this.form();
    if (!this.isEdit() && !f.slug) {
      this.form.update((x) => ({ ...x, slug: this.slugify(f.title) }));
    }
  }

  async onCoverFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input?.files?.[0];
    if (!file) return;

    // tamaño opcional (ejemplo: 2MB)
    const maxBytes = 2 * 1024 * 1024;
    if (file.size > maxBytes) {
      await this.swalWarn('Imagen muy pesada', 'Elige una de menos de 2 MB');
      input.value = '';
      return;
    }

    const base64 = await this.fileToDataUrl(file);
    this.form.update((x) => ({
      ...x,
      coverImageBase64: base64,
      coverImageContentType: file.type,
      coverUrl: base64, // preview inmediato
    }));
  }

  private fileToDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result as string);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  async submitForm() {
    const f = this.form();

    if (!f.title?.trim()) return this.swalWarn('Falta el título', 'El título es obligatorio');
    if (!f.slug?.trim()) return this.swalWarn('Falta el slug', 'El slug es obligatorio');
    if (!f.communityId) return this.swalWarn('Selecciona la comunidad', 'Debes elegir una comunidad');

    const payload: any = {
      communityId: f.communityId,
      title: f.title.trim(),
      slug: this.slugify(f.slug),
      category: f.category?.trim() || undefined,
      description: f.description?.trim() || undefined,
      visibility: f.visibility,
      status: f.status,
      coverImageBase64: f.coverImageBase64 || undefined,
      coverImageContentType: f.coverImageContentType || undefined,
      coverMediaId: !f.coverImageBase64 ? f.coverMediaId || undefined : undefined,
    };

    const req$ = this.isEdit() && f.id ? this.svc.update(f.id, payload) : this.svc.create(payload);

    req$.subscribe({
      next: async (saved) => {
        await this.swalSuccess(
          this.isEdit() ? 'Curso actualizado' : 'Curso creado',
          `"${saved?.title ?? f.title}" guardado correctamente`
        );
        this.closeModal();
        this.reload();
      },
      error: async (e) => {
        const msg = e?.error?.message ?? 'No se pudo guardar el curso';
        await this.swalError('Error', msg);
      },
    });
  }

  // trackBy estable
  trackById = (_: number, c: Curso) => c.id ?? _;

  // Helpers de cambio para inputs/selects
  onFieldChange<K extends keyof CursoForm>(key: K, value: CursoForm[K]) {
    this.form.update((f) => ({ ...f, [key]: value }));
    if (key === 'title' && !this.isEdit() && !this.form().slug) {
      const s = this.slugify(String(value ?? ''));
      this.form.update((ff) => ({ ...ff, slug: s }));
    }
  }

  onSlugChange(value: string) {
    this.form.update((f) => ({ ...f, slug: this.slugify(value) }));
  }

  async onCoverClear() {
    const ok = await this.swalConfirm('Quitar portada', '¿Deseas quitar la portada?');
    if (!ok) return;
    this.form.update((f) => ({
      ...f,
      coverUrl: null,
      coverMediaId: null,
      coverImageBase64: null,
      coverImageContentType: null,
    }));
  }
publishLoadingId: string | null = null;
deleteLoadingId: string | null = null;

togglePublishUI(c: any) {
  // Marca loading
  this.publishLoadingId = c._id;

  const next = c.status === 'published' ? 'draft' : 'published';
  // Llama a tu servicio real (ej: cursoAdminService.updateStatus)
  this.svc.update(c._id, { status: next }).subscribe({
    next: (u) => {
      c.status = u.status; // optimista
      this.toast.success(
        u.status === 'published' ? 'Curso publicado' : 'Curso despublicado'
      );
    },
    error: () => this.toast.error('No se pudo cambiar el estado'),
    complete: () => (this.publishLoadingId = null),
  });
}

confirmRemove(c: any) {
  if (!confirm('¿Eliminar este curso? Esta acción no se puede deshacer.')) return;

  this.deleteLoadingId = c._id;
  this.svc.remove(c._id).subscribe({
    next: () => {
      this.toast.success('Curso eliminado');
      // quítalo de tu arreglo local si corresponde
      this.items.set(this.items().filter(x => x.id !== c.id));
    },
    error: () => this.toast.error('No se pudo eliminar'),
    complete: () => (this.deleteLoadingId = null),
  });
}


}
