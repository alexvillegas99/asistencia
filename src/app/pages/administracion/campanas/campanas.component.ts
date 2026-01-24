import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { CampanaService } from '../../../services/campana.service';
type CampanaStatus = 'ACTIVA' | 'PROGRAMADA' | 'EXPIRADA' | 'INACTIVA';

function toStartOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function toEndOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}
@Component({
  selector: 'app-campanas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './campanas.component.html',
  styleUrls: ['./campanas.component.scss'],
})
export class CampanasComponent implements OnInit {
  campanas: any[] = [];

  // Modal & edición
  modalAbierto = false;
  editando = false;
  campanaId: any = null;

  // Form
  nuevaCampana: any = {
    imagen: '',
    link: '',
    fechaInicio: '',
    fechaFin: '',
    estado: true,
  };

  // Búsqueda / orden
  searchTerm = '';
  mostrarOrden = false;
  ordenActual: 'fechaInicio' | 'fechaFin' | 'estado' = 'fechaInicio';
  ordenAscendente = false;

  // Paginación
  currentPage = 1;
  itemsPerPage = 6;

  // Loading flags (opcionales)
  loadingList = false;
  saving = false;

  constructor(private readonly campanaService: CampanaService) {}

  ngOnInit() {
    this.getCampanas();
  }

  // ========= Carga =========
  getCampanas() {
    this.loadingList = true;
    this.campanaService.getCampanas().subscribe({
      next: (campanas: any[]) => {
        const list = Array.isArray(campanas) ? campanas : [];
        // Orden por fechaInicio desc por defecto
        this.campanas = list.sort((a, b) => {
          const av = new Date(a?.fechaInicio ?? 0).getTime();
          const bv = new Date(b?.fechaInicio ?? 0).getTime();
          return bv - av;
        });
        this.loadingList = false;
        this.currentPage = 1;
      },
      error: () => {
        this.loadingList = false;
        Swal.fire('Error', 'No se pudieron cargar las campañas.', 'error');
      },
    });
  }

  // ========= Derivados (filtro/orden/paginación) =========
  get campanasFiltradas(): any[] {
    const q = this.searchTerm.trim().toLowerCase();
    const base = !q
      ? this.campanas
      : this.campanas.filter((c) => (c?.link || '').toLowerCase().includes(q));

    const sorted = [...base].sort((a, b) => {
      if (this.ordenActual === 'estado') {
        const av = !!a.estado ? 1 : 0;
        const bv = !!b.estado ? 1 : 0;
        return this.ordenAscendente ? av - bv : bv - av;
      }
      if (this.ordenActual === 'fechaInicio') {
        const av = new Date(a?.fechaInicio ?? 0).getTime();
        const bv = new Date(b?.fechaInicio ?? 0).getTime();
        return this.ordenAscendente ? av - bv : bv - av;
      }
      // fechaFin
      const av = new Date(a?.fechaFin ?? 0).getTime();
      const bv = new Date(b?.fechaFin ?? 0).getTime();
      return this.ordenAscendente ? av - bv : bv - av;
    });

    return sorted;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.campanasFiltradas.length / this.itemsPerPage));
  }

  get campanasPaginadas(): any[] {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return this.campanasFiltradas.slice(start, start + this.itemsPerPage);
  }

  cambiarPagina(p: number) {
    if (p >= 1 && p <= this.totalPages) this.currentPage = p;
  }

  ordenarPor(campo: 'fechaInicio' | 'fechaFin' | 'estado') {
    if (this.ordenActual === campo) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.ordenActual = campo;
      this.ordenAscendente = false;
    }
  }

  // ========= Modal =========
  abrirModal() {
    this.modalAbierto = true;
    if (!this.editando) {
      this.clearForm();
    }
  }

  cerrarModal() {
    this.modalAbierto = false;
    this.editando = false;
    this.campanaId = null;
  }

  // ========= CRUD =========
  addCampana() {
    const { imagen, fechaInicio, fechaFin } = this.nuevaCampana;
    if (!imagen || !fechaInicio || !fechaFin) {
      Swal.fire('Error', 'La imagen, fecha de inicio y fecha de fin son obligatorias.', 'error');
      return;
    }

    Swal.fire({
      title: '¿Confirmar la creación de la campaña?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, crear',
      cancelButtonText: 'Cancelar',
    }).then((r) => {
      if (!r.isConfirmed) return;

      this.saving = true;
      this.campanaService.addCampana(this.nuevaCampana).subscribe({
        next: (resp) => {
          this.saving = false;
          Swal.fire('Éxito', 'Campaña creada correctamente.', 'success');
          this.campanas.unshift(resp);
          this.clearForm();
          this.cerrarModal();
        },
        error: () => {
          this.saving = false;
          Swal.fire('Error', 'No se pudo crear la campaña.', 'error');
        },
      });
    });
  }

  editarCampana(campana: any) {
    this.editando = true;
    this.campanaId = campana?._id;

    this.nuevaCampana = {
      imagen: campana.imagen || '',
      link: campana.link || '',
      fechaInicio: campana.fechaInicio
        ? new Date(campana.fechaInicio).toISOString().slice(0, 10)
        : '',
      fechaFin: campana.fechaFin ? new Date(campana.fechaFin).toISOString().slice(0, 10) : '',
      estado: !!campana.estado,
    };

    this.abrirModal();
  }

  actualizarCampana() {
    if (!this.campanaId) return;

    this.campanaService.updateCampana(this.campanaId, this.nuevaCampana).subscribe({
      next: () => {
        Swal.fire('Éxito', 'Campaña actualizada correctamente.', 'success');
        this.getCampanas();
        this.clearForm();
        this.cerrarModal();
      },
      error: () => {
        Swal.fire('Error', 'No se pudo actualizar la campaña.', 'error');
      },
    });
  }

  // ========= Utilidades =========
  clearForm() {
    this.nuevaCampana = {
      imagen: '',
      link: '',
      fechaInicio: '',
      fechaFin: '',
      estado: true,
    };
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || !input.files.length) return;

    const file = input.files[0];
    // (opcional) límite 3 MB
    if (file.size > 3 * 1024 * 1024) {
      Swal.fire('Imagen demasiado grande', 'Máximo permitido: 3MB.', 'warning');
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = (e: any) => (this.nuevaCampana.imagen = e.target.result as string);
    reader.readAsDataURL(file);
  }
    /** Devuelve el estado real de la campaña considerando fechas + flag "estado" */
  getStatus(c: any): CampanaStatus {
    if (!c?.estado) return 'INACTIVA';

    const now = new Date();
    const hoy0 = toStartOfDay(now);

    const fi = c?.fechaInicio ? toStartOfDay(new Date(c.fechaInicio)) : null;
    const ff = c?.fechaFin ? toEndOfDay(new Date(c.fechaFin)) : null;

    if (!fi || !ff) return 'INACTIVA'; // si faltan fechas, la tratamos como inactiva

    if (hoy0 < fi) return 'PROGRAMADA';
    if (hoy0 > ff) return 'EXPIRADA';
    return 'ACTIVA';
  }

  /** Útil si quieres ocultar expiradas en la app o en un listado público */
  isActiveNow(c: any): boolean {
    return this.getStatus(c) === 'ACTIVA';
  }

  /** Texto del badge */
  statusLabel(s: CampanaStatus): string {
    switch (s) {
      case 'ACTIVA': return 'Activa';
      case 'PROGRAMADA': return 'Programada';
      case 'EXPIRADA': return 'Expirada';
      default: return 'Inactiva';
    }
  }

  /** Clases Tailwind del badge */
  getBadgeClasses(s: CampanaStatus): string {
    switch (s) {
      case 'ACTIVA':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'PROGRAMADA':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'EXPIRADA':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default: // INACTIVA
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  }

  /** Puntito de color dentro del badge */
  getDotClasses(s: CampanaStatus): string {
    switch (s) {
      case 'ACTIVA': return 'bg-emerald-500';
      case 'PROGRAMADA': return 'bg-amber-500';
      case 'EXPIRADA': return 'bg-rose-500';
      default: return 'bg-gray-400';
    }
  }
}
