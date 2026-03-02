import { CursoService } from './../../../../../services/curso.service';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import * as bootstrap from 'bootstrap';
import Swal from 'sweetalert2';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../../services/auth.service';
import { Router } from '@angular/router';
import { AsistentesService } from '../../../../../services/asistentes.service';
import * as XLSX from 'xlsx';
@Component({
  selector: 'app-cursos-visor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cursos-visor.component.html',
  styleUrls: ['./cursos-visor.component.scss'],
})
export class CursosVisorComponent implements OnInit {

  cursoSeleccionado = new CustomEvent<any>('cursoSeleccionado');

  // ===============================
  // 🔹 NUEVO: control de pantallas
  // ===============================
  vista: 'cursos' | 'estudiantes' | 'busqueda' = 'cursos';

  // ===== Estado =====
  cursos: any[] = [];
  selectedCurso: any | null = null;
  searchTerm = '';

  ordenActual: 'createdAt' | 'totalAsistentes' = 'createdAt';
  ordenAscendente = false;
  mostrarOrden = false;

  // Paginación cursos
  currentPage2 = 1;
  itemsPerPage2 = 5;

  // Badges demo
  badgesMap: { [cursoId: string]: string[] } = {};
  private allBadges = ['A', 'C', 'D', 'E', 'E+'];

  // Modales (cursos)
  newCurso: any = { nombre: '', estado: 'Activo' };
  editingCurso: any = { nombre: '', estado: '' };
  agregar = false;
  migrar = false;

  // ===============================
  // 🔹 NUEVO: estudiantes
  // ===============================
  estudiantes: any[] = [];
  cargandoEstudiantes = false;

  constructor(
    private readonly cursoService: CursoService,
    public readonly authService: AuthService,
    private readonly router: Router,
    private readonly asistentesService: AsistentesService
  ) {
    if (this.authService.user.rol === 'ADMIN') {
      this.agregar = true;
      this.migrar = true;
    }
  }

  ngOnInit(): void {
    this.obtenerCursos();
  }

  // ===============================
  // 🔹 NUEVO: navegación vistas
  // ===============================
  verCursos() {
    this.vista = 'cursos';
  }

  verBusqueda() {
    this.vista = 'busqueda';
  }

  verEstudiantes() {
    this.vista = 'estudiantes';
    this.cargarEstudiantes();
  }

  // ===============================
  // 🔹 NUEVO: cargar estudiantes
  // ===============================
  cargarEstudiantes() {
    this.cargandoEstudiantes = true;
    this.asistentesService.getAllAsistentes().subscribe({
      next: (data: any[]) => {
        this.estudiantes = data;
        this.cargandoEstudiantes = false;
        console.log(this.estudiantes)
      },
      error: () => {
        this.cargandoEstudiantes = false;
        Swal.fire('Error', 'No se pudieron cargar los estudiantes', 'error');
      },
    });
  }

  // ===== Helpers Badges Demo =====
  generateRandomBadges(): string[] {
    const count = Math.floor(Math.random() * 2) + 4;
    return this.shuffleArray(this.allBadges).slice(0, count);
  }

  shuffleArray(array: string[]): string[] {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // ===== Cursos API =====
  obtenerCursos() {
    this.cursoService.getCursos().subscribe({
      next: (cursos) => {
        this.cursos = cursos;
        this.cursos.forEach((curso) => {
          this.badgesMap[curso._id] = this.generateRandomBadges();
        });
        localStorage.setItem('cursos', JSON.stringify(this.cursos));
        console.log(this.cursos)
      },
      error: () => Swal.fire('Error', 'Error al cargar cursos', 'error'),
    });
  }

  // ===== Selección =====
  selectCurso(curso: any) {
    localStorage.setItem('selectedCurso', JSON.stringify(curso));
    this.router.navigate(['/cursos', curso._id, 'asistentes']);
  }

  // ===== UI / Orden =====
  get totalPages2(): number {
    return Math.ceil(this.cursosFiltrados.length / this.itemsPerPage2);
  }

  get cursosPaginados() {
    const start = (this.currentPage2 - 1) * this.itemsPerPage2;
    return this.cursosFiltrados.slice(start, start + this.itemsPerPage2);
  }

  cambiarPagina(pagina: number) {
    if (pagina >= 1 && pagina <= this.totalPages2) {
      this.currentPage2 = pagina;
    }
  }

  ordenarPor(campo: 'createdAt' | 'totalAsistentes') {
    if (this.ordenActual === campo) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.ordenActual = campo;
      this.ordenAscendente = false;
    }

    this.cursos.sort((a, b) => {
      const aValor = a[campo];
      const bValor = b[campo];
      if (aValor < bValor) return this.ordenAscendente ? -1 : 1;
      if (aValor > bValor) return this.ordenAscendente ? 1 : -1;
      return 0;
    });
  }

  get cursosFiltrados(): any[] {
    const q = this.norm(this.searchTerm || '');
    if (!q) return this.cursos;
    return this.cursos.filter((c) =>
      this.norm(c?.nombre || '').includes(q)
    );
  }

  // ===== Migración =====
  async migrarCursos() {
    const confirm = await Swal.fire({
      title: '¿Mover todos los asistentes?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, mover ahora',
      cancelButtonText: 'Cancelar',
    });

    if (!confirm.isConfirmed) return;

    Swal.fire({ title: 'Migrando…', didOpen: () => Swal.showLoading() });

    this.asistentesService.migrarTodos().subscribe({
      next: () => Swal.fire('Listo', 'Migración completa', 'success'),
      error: () => Swal.fire('Error', 'Error al migrar', 'error'),
    });
  }

  // ===== Utilidades =====
  private norm(s: any): string {
    return (s ?? '')
      .toString()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .trim();
  }

  // ===== Búsqueda global =====
  modoBusqueda = false;
  terminoBusqueda = '';
  resultadosBusqueda: any[] = [];
  errorBusqueda = '';
  cargandoBusqueda = false;

  buscarGlobal() {
    const q = (this.terminoBusqueda || '').trim();
    if (!q) return;

    this.cargandoBusqueda = true;
    this.asistentesService.getAsistenciasGlobal(q).subscribe({
      next: (res: any[]) => {
        this.resultadosBusqueda = res;
        this.cargandoBusqueda = false;
      },
      error: () => {
        this.errorBusqueda = 'Error en búsqueda';
        this.cargandoBusqueda = false;
      },
    });
  }

  limpiarBusqueda() {
    this.terminoBusqueda = '';
    this.resultadosBusqueda = [];
    this.errorBusqueda = '';
  }

  // ===== Navegar a curso (reutilizado) =====
  irAlCurso(curso?: any) {
    if (!curso) return;
    localStorage.setItem('selectedCurso', JSON.stringify(curso));
    this.router.navigate(['/cursos', curso._id, 'asistentes']);
  }

  calcularPorcentajeAsistencia(asistencias: number, totalDiasClase: number): number {
    if (!totalDiasClase) return 0;
    return Math.min(Math.round((asistencias / totalDiasClase) * 100), 100);
  }
  openAddCursoModal() {
  const modalElement = document.getElementById('addCursoModal') as HTMLElement;
  const modal = new bootstrap.Modal(modalElement, {
    backdrop: false,
    keyboard: true,
  });
  modal.show();
}

addCurso() {
  if (!this.newCurso.nombre) return;

  this.cursoService.addCurso(this.newCurso).subscribe({
    next: (curso) => {
      this.cursos.unshift(curso);
      const modalElement = document.getElementById('addCursoModal') as HTMLElement;
      bootstrap.Modal.getInstance(modalElement)?.hide();
      Swal.fire('Éxito', 'Curso agregado exitosamente', 'success');
      this.newCurso = { nombre: '', estado: 'Activo' };
    },
    error: () => Swal.fire('Error', 'Error al agregar curso', 'error'),
  });
}
confirmEditCurso(curso: any, event: Event) {
  event.stopPropagation();

  this.cursoService.getCurso(curso._id).subscribe({
    next: (c) => {
      this.editingCurso = { ...c };

      // 🔹 Cargar horario existente si viene del backend
      this.horarioPreview = Array.isArray(c.horario) ? c.horario : [];

      const modalElement = document.getElementById('editCursoModal') as HTMLElement;
      const modal = new bootstrap.Modal(modalElement, {
        backdrop: false,
        keyboard: true,
      });
      modal.show();
    },
    error: () => {
      Swal.fire('Error', 'No se pudo cargar el curso', 'error');
    },
  });
}


saveCursoChanges() {
  if (!this.editingCurso.nombre || !this.editingCurso.estado) {
    Swal.fire('Error', 'Complete todos los campos', 'error');
    return;
  }

  // 🔹 Forzar que horario sea JSON válido
  this.editingCurso.horario = Array.isArray(this.horarioPreview)
    ? this.horarioPreview
    : [];

  this.cursoService
    .updateCurso(this.editingCurso._id, this.editingCurso)
    .subscribe({
      next: (updated) => {
        const i = this.cursos.findIndex(c => c._id === updated._id);
        if (i >= 0) this.cursos[i] = updated;

        const modalElement = document.getElementById('editCursoModal') as HTMLElement;
        bootstrap.Modal.getInstance(modalElement)?.hide();

        Swal.fire('Éxito', 'Curso actualizado', 'success');
      },
      error: () => Swal.fire('Error', 'Error al actualizar', 'error'),
    });
}

confirmDeleteCurso(cursoId: string, event: Event) {
  event.stopPropagation();

  Swal.fire({
    title: 'Eliminar Curso',
    text: 'Esta acción no se puede deshacer',
    icon: 'warning',
    showCancelButton: true,
    confirmButtonText: 'Sí, eliminar',
    cancelButtonText: 'Cancelar',
  }).then((r) => {
    if (r.isConfirmed) this.deleteCurso(cursoId);
  });
}

deleteCurso(cursoId: string) {
  this.cursoService.deleteCurso(cursoId).subscribe({
    next: () => {
      this.cursos = this.cursos.filter(c => c._id !== cursoId);
      Swal.fire('Eliminado', 'Curso eliminado', 'success');
    },
    error: () => Swal.fire('Error', 'No se pudo eliminar', 'error'),
  });
}
async onImageSelected(event: Event, target: 'new' | 'edit') {
  const input = event.target as HTMLInputElement;
  if (!input.files || !input.files.length) return;

  const file = input.files[0];
  const reader = new FileReader();

  reader.onload = () => {
    if (target === 'new') {
      this.newCurso.imagen = reader.result as string;
    } else {
      this.editingCurso.imagen = reader.result as string;
    }
  };

  reader.readAsDataURL(file);
}

// =======================
// 🔎 Filtros estudiantes
// =======================
filtroCursoId  = '';
filtroNombre = '';
filtroCedula = '';
filtroCategoria = '';
categoriasDisponibles = [
  'NICPREU',
  'NICFORCE',
  'ALGORITHMICS',
];
get cursosDisponiblesFiltro(): { id: string; nombre: string }[] {
  const map = new Map<string, string>();

  for (const e of this.estudiantes) {
    if (!Array.isArray(e.cursos)) continue;
    for (const c of e.cursos) {
      if (c?._id && c?.nombre) {
        map.set(c._id, c.nombre);
      }
    }
  }

  return Array.from(map.entries()).map(([id, nombre]) => ({ id, nombre }));
}



get estudiantesFiltrados(): any[] {
  return this.estudiantes.filter(e => {
    const nombreOk = this.norm(e.nombre).includes(this.norm(this.filtroNombre));
    const cedulaOk = this.norm(e.cedula).includes(this.norm(this.filtroCedula));

    const cursoOk =
      !this.filtroCursoId ||
      (Array.isArray(e.cursos) &&
        e.cursos.some((c: any) => c._id === this.filtroCursoId));

    const categoriaAsistente = e.categoria || 'Sin categoría';
    const categoriaOk =
      !this.filtroCategoria ||
      categoriaAsistente === this.filtroCategoria;

    return nombreOk && cedulaOk && cursoOk && categoriaOk;
  });
}

exportarExcel() {
  const data = this.estudiantesFiltrados.map((e: any) => ({
    'Cédula': e.cedula,
    'Nombre': e.nombre,
    'Categoría': e.categoria || 'Sin categoría',
    'Periodo': e.periodo || 'Sin periodo',
    'Cursos': Array.isArray(e.cursos)
      ? e.cursos.map((c: any) => c?.nombre || 'Curso').join(', ')
      : '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(data);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Estudiantes');

  XLSX.writeFile(workbook, 'estudiantes.xlsx');
}
horarioPreview: any[] = [];
onHorarioExcelSelected(event: any) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = (e: any) => {
    const binaryStr = e.target.result;
    const workbook = XLSX.read(binaryStr, { type: 'binary' });

    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];

    const data = XLSX.utils.sheet_to_json(sheet);

    this.horarioPreview = data;

    // Guardarlo en el curso
    this.editingCurso.horario = data;
  };

  reader.readAsBinaryString(file);
}

descargarHorarioExcel() {
  if (!this.horarioPreview?.length) return;

  const worksheet = XLSX.utils.json_to_sheet(this.horarioPreview);
  const workbook = XLSX.utils.book_new();

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Horario');

  const nombre = this.editingCurso?.nombre || 'horario';

  XLSX.writeFile(workbook, `${nombre}_horario.xlsx`);
}
tieneHorario(curso: any): boolean {
  return Array.isArray(curso?.horario) && curso.horario.length > 0;
}


}
