// community-list.component.ts
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { CommunityAdminService } from './community-admin.service';
import { SkoolCommunity } from './community.model';
import { MediaService } from '../../../../services/media.service';

function slugify(v: string) {
  return (v || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

@Component({
  selector: 'app-community-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  templateUrl: './community-list.component.html',
})
export class CommunityListComponent {
  private svc = inject(CommunityAdminService);
  private media = inject(MediaService);

  // Filtros / vista
  q = '';
  status = signal('');
  visibility = signal('');
  items = signal<SkoolCommunity[]>([]);
  total = signal(0);
  page = signal(1);
  limit = 12;
  loading = signal(false);

  // Modal state
  modalOpen = signal(false);
  isEdit = signal(false);
  form = {
    id: '' as string | undefined,
    name: '',
    slug: '',
    description: '',
    visibility: 'private' as 'public'|'private',
    status: 'active' as 'active'|'archived',
    avatarMediaId: '' as string | undefined,
    bannerMediaId: '' as string | undefined,
    // Previews
    avatarUrl: '' as string | undefined,
    bannerUrl: '' as string | undefined,
  };

  ngOnInit() { this.reload(); }

  reload() {
    this.loading.set(true);
    const params: any = {
      q: this.q || undefined,
      status: this.status() || undefined,
      visibility: this.visibility() || undefined,
      limit: this.limit,
      skip: (this.page() - 1) * this.limit,
    };
    this.svc.list(params).subscribe({
      next: (r) => { this.items.set(r.items); this.total.set(r.total); console.log(r); },
      error: async () => { await Swal.fire('Error', 'No se pudieron cargar las comunidades', 'error'); },
      complete: () => this.loading.set(false),
    });
  }

  clear() {
    this.q = ''; this.status.set(''); this.visibility.set(''); this.page.set(1); this.reload();
  }

  nextPage() { if (this.page() * this.limit < this.total()) { this.page.update(p => p+1); this.reload(); }}
  prevPage() { if (this.page() > 1) { this.page.update(p => p-1); this.reload(); }}

  trackById = (_: number, c: any) => c?.id ?? c?._id ?? _;

  // ===== MODAL (HTML) =====
  openCreate() {
    this.isEdit.set(false);
    this.form = {
      id: undefined,
      name: '',
      slug: '',
      description: '',
      visibility: 'private',
      status: 'active',
      avatarMediaId: undefined,
      bannerMediaId: undefined,
      avatarUrl: undefined,
      bannerUrl: undefined,
    };
    this.modalOpen.set(true);
  }

  openEdit(c: SkoolCommunity) {
    this.isEdit.set(true);
    this.form = {
      id: (c as any).id ?? c._id,
      name: c.name,
      slug: c.slug,
      description: c.description ?? '',
      visibility: c.visibility,
      status: c.status,
      avatarMediaId: typeof c.avatarMediaId === 'string' ? c.avatarMediaId : (c.avatarMediaId?._id as any),
      bannerMediaId: typeof c.bannerMediaId === 'string' ? c.bannerMediaId : (c.bannerMediaId?._id as any),
      avatarUrl: typeof c.avatarMediaId === 'object' ? c.avatarMediaId?.url : undefined,
      bannerUrl: typeof c.bannerMediaId === 'object' ? c.bannerMediaId?.url : undefined,
    };
    this.modalOpen.set(true);
  }

  closeModal() { this.modalOpen.set(false); }

  onNameInput() {
    if (!this.isEdit() && !this.form.slug) this.form.slug = slugify(this.form.name);
  }

  async onAvatarFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const b64 = await this.fileToBase64(file);
    const res = await this.media.uploadBase64(b64 as string, 'communities/avatar', file.type).toPromise();
    this.form.avatarMediaId = res.mediaId;
    this.form.avatarUrl = res.url;
  }

  async onBannerFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const b64 = await this.fileToBase64(file);
    const res = await this.media.uploadBase64(b64 as string, 'communities/banner', file.type).toPromise();
    this.form.bannerMediaId = res.mediaId;
    this.form.bannerUrl = res.url;
  }

  private fileToBase64(file: File) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async submitForm() {
    if (!this.form.name?.trim()) { await Swal.fire('Validación', 'El nombre es obligatorio', 'warning'); return; }
    if (!this.form.slug?.trim()) { await Swal.fire('Validación', 'El slug es obligatorio', 'warning'); return; }

    const payload: any = {
      name: this.form.name.trim(),
      slug: slugify(this.form.slug),
      description: this.form.description?.trim() || '',
      visibility: this.form.visibility,
      status: this.form.status,
      avatarMediaId: this.form.avatarMediaId,
      bannerMediaId: this.form.bannerMediaId,
    };

    try {
      if (this.isEdit() && this.form.id) {
        const updated = await this.svc.update(this.form.id, payload).toPromise();
        await Swal.fire('Guardado', `Comunidad "${updated?.name}" actualizada.`, 'success');
      } else {
        const created = await this.svc.create(payload).toPromise();
        await Swal.fire('¡Creada!', `Comunidad "${created?.name}" creada correctamente.`, 'success');
      }
      this.closeModal();
      this.reload();
    } catch (e: any) {
      const msg = e?.error?.message ?? 'No se pudo guardar';
      await Swal.fire('Error', msg, 'error');
    }
  }

  async changeVisibility(c: SkoolCommunity) {
    const next = c.visibility === 'public' ? 'private' : 'public';
    try {
      const updated = await this.svc.update((c as any).id ?? (c as any)._id, { visibility: next }).toPromise();
      await Swal.fire('Listo', `Visibilidad: ${updated?.visibility}`, 'success');
      this.reload();
    } catch { await Swal.fire('Error', 'No se pudo cambiar la visibilidad', 'error'); }
  }

  async changeStatus(c: SkoolCommunity) {
    const next = c.status === 'active' ? 'archived' : 'active';
    try {
      const updated = await this.svc.update((c as any).id ?? (c as any)._id, { status: next }).toPromise();
      await Swal.fire('Listo', `Estado: ${updated?.status}`, 'success');
      this.reload();
    } catch { await Swal.fire('Error', 'No se pudo cambiar el estado', 'error'); }
  }

  // Pon esto dentro de la clase CommunityListComponent

// Type guard: ¿es objeto MediaPopulate?
isMediaObj(v: any): v is { _id: string; url?: string } {
  return !!v && typeof v === 'object' && '_id' in v;
}

// Devuelve la URL si existe (si es string => no hay url)
mediaUrl(v: string | { _id: string; url?: string } | undefined): string | null {
  return this.isMediaObj(v) ? (v.url ?? null) : null;
}

// Devuelve el id (soporta string u objeto)
mediaId(v: string | { _id: string; url?: string } | undefined): string | null {
  if (!v) return null;
  return this.isMediaObj(v) ? v._id : v;
}

}
