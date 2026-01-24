import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { NotificacionService } from '../../../services/notificaciones.service';

@Component({
  selector: 'app-notificaciones',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notificaciones.component.html',
  styleUrls: ['./notificaciones.component.scss'],
})
export class NotificacionesComponent {
  // ===== Datos =====
  notifications: any[] = [];

  // ===== UI: modal (sin bootstrap.js) =====
  modalAbierto = false;

  // ===== Form =====
  newNotification: any = {
    message: {
      notification: {
        title: '',
        body: '',
        image: '' as string | null, // dataURL base64
      },
      data: {
        link: '',
      },
      // topic se setea al enviar
    },
    date: new Date(),
  };

  // ===== Toolbar: búsqueda / orden =====
  searchTerm = '';
  mostrarOrden = false;
  ordenActual: 'date' | 'title' = 'date';
  ordenAscendente = false;

  // ===== Paginación =====
  currentPage = 1;
  itemsPerPage = 6;

  // ===== Loading flags (opcionales) =====
  loadingList = false;
  saving = false;
  resendingId: any = null;

  constructor(private notificacionService: NotificacionService) {}

  ngOnInit(): void {
    this.getNotificaciones();
  }

  // =========================
  // Carga de notificaciones
  // =========================
  getNotificaciones(): void {
    this.loadingList = true;
    this.notificacionService.getNotificaciones().subscribe({
      next: (notificaciones: any[]) => {
        // Asegura array y orden por fecha desc por defecto
        const list = Array.isArray(notificaciones) ? notificaciones : [];
        this.notifications = list.sort((a, b) => {
          const av = new Date(a?.date ?? 0).getTime();
          const bv = new Date(b?.date ?? 0).getTime();
          return bv - av;
        });
        this.loadingList = false;
        // Reinicia a la primera página si cambió el dataset
        this.currentPage = 1;
      },
      error: () => {
        this.loadingList = false;
        Swal.fire('Error', 'Ocurrió un error al cargar las notificaciones.', 'error');
      },
    });
  }

  // =========================
  // Derivados (filtro/orden/paginación)
  // =========================
  get notificacionesFiltradas(): any[] {
    const q = this.searchTerm.trim().toLowerCase();
    const base = !q
      ? this.notifications
      : this.notifications.filter((n) => {
          const t = (n?.message?.notification?.title || '').toLowerCase();
          const b = (n?.message?.notification?.body || '').toLowerCase();
          return t.includes(q) || b.includes(q);
        });

    // Orden dinámico
    const sorted = [...base].sort((a, b) => {
      if (this.ordenActual === 'date') {
        const av = new Date(a?.date ?? 0).getTime();
        const bv = new Date(b?.date ?? 0).getTime();
        return this.ordenAscendente ? av - bv : bv - av;
      } else {
        const av = (a?.message?.notification?.title || '').toLowerCase();
        const bv = (b?.message?.notification?.title || '').toLowerCase();
        return this.ordenAscendente ? av.localeCompare(bv) : bv.localeCompare(av);
      }
    });

    return sorted;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.notificacionesFiltradas.length / this.itemsPerPage));
  }

  get notificacionesPaginadas(): any[] {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return this.notificacionesFiltradas.slice(start, start + this.itemsPerPage);
  }

  cambiarPagina(p: number): void {
    if (p >= 1 && p <= this.totalPages) this.currentPage = p;
  }

  ordenarPor(campo: 'date' | 'title'): void {
    if (this.ordenActual === campo) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.ordenActual = campo;
      this.ordenAscendente = false;
    }
  }

  // =========================
  // Modal
  // =========================
  abrirModal(): void {
    this.modalAbierto = true;
    // (opcional) limpiar form cada vez que se abre
    this.newNotification = {
      message: {
        notification: { title: '', body: '', image: '' },
        data: { link: '' },
      },
      date: new Date(),
    };
  }

  cerrarModal(): void {
    this.modalAbierto = false;
  }

  // =========================
  // Acciones
  // =========================
  addNotification(): void {
    const title = this.newNotification?.message?.notification?.title?.trim();
    const body = this.newNotification?.message?.notification?.body?.trim();

    if (!title || !body) {
      Swal.fire('Error', 'El título y el cuerpo son obligatorios.', 'error');
      return;
    }

    Swal.fire({
      title: '¿Confirmar el envío de la notificación?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, enviar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.saving = true;
      // Tema por defecto (como tenías)
      this.newNotification.message.topic = 'all';

      this.notificacionService.addNotificacion(this.newNotification).subscribe({
        next: () => {
          this.saving = false;
          Swal.fire('Éxito', 'Notificación enviada correctamente.', 'success');
          this.getNotificaciones();
          this.cerrarModal();
        },
        error: () => {
          this.saving = false;
          Swal.fire('Error', 'No se pudo enviar la notificación.', 'error');
        },
      });
    });
  }

  reenviarNotificacion(notification: any): void {
    Swal.fire({
      title: '¿Reenviar esta notificación?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, reenviar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (!result.isConfirmed) return;

      this.resendingId = notification?._id ?? notification;
      this.notificacionService.reenviarNotificacion(notification?.message ?? notification).subscribe({
        next: () => {
          this.resendingId = null;
          Swal.fire('Éxito', 'Notificación reenviada correctamente.', 'success');
        },
        error: () => {
          this.resendingId = null;
          Swal.fire('Error', 'No se pudo reenviar la notificación.', 'error');
        },
      });
    });
  }

  // =========================
  // Imagen → base64
  // =========================
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files.length) return;

    const file = input.files[0];

    // (opcional) límite de tamaño
    if (file.size > 3 * 1024 * 1024) {
      Swal.fire('Imagen demasiado grande', 'El tamaño máximo es 3MB.', 'warning');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e: any) => {
      this.newNotification.message.notification.image = e.target.result as string;
    };
    reader.readAsDataURL(file);
  }
}
