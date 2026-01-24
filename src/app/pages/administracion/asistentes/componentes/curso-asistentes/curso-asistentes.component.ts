import {
  Component,
  ElementRef,
  Input,
  OnInit,
  Output,
  EventEmitter,
  ViewChild,
} from '@angular/core';
import * as bootstrap from 'bootstrap';
import Swal from 'sweetalert2';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { AsistentesService } from '../../../../../services/asistentes.service';
import { AuthService } from '../../../../../services/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-curso-asistentes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './curso-asistentes.component.html',
  styleUrls: ['./curso-asistentes.component.scss'],
})
export class CursoAsistentesComponent implements OnInit {
  @Input({ required: true }) selectedCurso!: any;
  @Output() volver = new EventEmitter<void>();

  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  asistentes: any[] = [];
  searchTerm = '';
sortMode: 'nombre' | 'apellido' = 'nombre';
getNombreVisible(nombre: string): string {
  if (!nombre) return '';
  const partes = nombre.trim().split(/\s+/);
  if (this.sortMode === 'apellido' && partes.length > 2) {
    const mitad = Math.floor(partes.length / 2);
    const apellidos = partes.slice(-mitad).join(' ');
    const nombres = partes.slice(0, -mitad).join(' ');
    return `${apellidos} ${nombres}`;
  }
  return nombre;
}

  // Modales asistentes
  newAsistente: any = { cedula: '', nombre: '', curso: '' };
  editingAsistente: any = { cedula: '', nombre: '', cursoId: '' };

  constructor(
    private readonly asistentesService: AsistentesService,
    public readonly authService: AuthService,
    private readonly router: Router
  ) {
    //obtener id de url que esta en posicion length - 1
    const url = this.router.url;
    const id = url.split('/').at(-2);
    this.selectedCurso = JSON.parse(
      localStorage.getItem('selectedCurso') || '{}'
    );
    console.log(this.selectedCurso);

    if (this.authService.user.rol === 'ADMIN') {
      this.agregar = true;
      this.migrar = true;
      this.subirExcel = true;
      this.descargarExcel = true;
      this.descargarQR = true;
      this.descargarQRLote = true;
      this.editar = true;
      this.eliminar = true;
      this.cambiarCurso = true;
    } else if (this.authService.user.rol === 'PROFESOR') {
      this.agregar = false;
      this.migrar = false;
      this.subirExcel = false;
      this.descargarExcel = true;
      this.descargarQR = true;
      this.descargarQRLote = false;
      this.editar = false;
      this.eliminar = false;
      this.cambiarCurso = false;
    } else if (this.authService.user.rol === 'PSICOLOGO') {
      this.agregar = false;
      this.migrar = false;
      this.subirExcel = false;
      this.descargarExcel = false;
      this.descargarQR = false;
      this.descargarQRLote = false;
      this.editar = false;
      this.eliminar = false;
      this.cambiarCurso = false;
    } else if (this.authService.user.rol === 'ASESOR') {
      this.agregar = false;
      this.migrar = false;
      this.subirExcel = false;
      this.descargarExcel = true;
      this.descargarQR = true;
      this.descargarQRLote = false;
      this.editar = false;
      this.eliminar = false;
      this.cambiarCurso = true;
    }
  }
  agregar: boolean = false;
  migrar: boolean = false;
  subirExcel = false;
  descargarExcel = false;
  descargarQR = false;
  descargarQRLote = false;
  editar: boolean = false;
  eliminar: boolean = false;
  cambiarCurso: boolean = false;

  ngOnInit(): void {
    console.log(this.selectedCurso);
    if (this.selectedCurso?._id) {
      this.obtenerAsistentes(this.selectedCurso._id);
    }
  }

  // ===== Navegación =====
  backToCursos() {
    this.router.navigate(['/cursos']);
  }

  // ===== QR / Excel Trigger =====
  triggerFileInput() {
    this.fileInput.nativeElement.click();
  }
  downloadQr(asistente: any) {
    asistente.curso= this.selectedCurso._id;
    this.asistentesService.generateQr(asistente);
  }
  descargarLoteQR() {
    this.asistentesService.generateQrForAsistente(this.selectedCurso._id);
  }

  // ===== Asistentes API =====
  obtenerAsistentes(cursoId: string) {
    this.asistentesService.getAsistentesByCurso(cursoId).subscribe({
      next: (asistentes) => {
        this.asistentes = asistentes;
        console.log(asistentes);
      },
      error: () => Swal.fire('Error', 'Error al cargar asistentes', 'error'),
    });
  }

  // ===== Modales =====
  openAddAsistenteModal() {
    this.newAsistente = {
      cedula: '',
      nombre: '',
      curso: this.selectedCurso._id,
    };
    const modalElement = document.getElementById('addModal') as HTMLElement;
    const modal = new bootstrap.Modal(modalElement, {
      backdrop: false,
      keyboard: true,
    });
    modal.show();
  }
  openEditAsistenteModal(asistente: any) {
    this.editingAsistente = { ...asistente };
    const modalElement = document.getElementById('editModal') as HTMLElement;
    const modal = new bootstrap.Modal(modalElement, {
      backdrop: false,
      keyboard: true,
    });
    modal.show();
  }

  // ===== CRUD Asistentes =====
  addAsistente() {
    if (this.newAsistente.cedula && this.newAsistente.nombre) {
      this.asistentesService
        .createAsistente({
          ...this.newAsistente,
          curso: this.selectedCurso._id,
        })
        .subscribe({
          next: (asistente) => {
            this.asistentes.push(asistente);
            const modalElement = document.getElementById(
              'addModal'
            ) as HTMLElement;
            bootstrap.Modal.getInstance(modalElement)?.hide();
            Swal.fire('Éxito', 'Asistente agregado exitosamente', 'success');
          },
          error: (err) => {
            if (err?.error?.statusCode === 409) {
              Swal.fire(
                'Error',
                'Ya existe un participante con esa cédula',
                'error'
              );
            } else {
              Swal.fire('Error', 'Error al agregar asistente', 'error');
            }
          },
        });
    }
  }
  saveChanges(): void {
    if (
      this.editingAsistente.cedula &&
      this.editingAsistente.nombre &&
      this.editingAsistente.estado !== undefined
    ) {
      this.asistentesService
        .updateAsistente(this.editingAsistente._id, this.editingAsistente)
        .subscribe({
          next: (updatedAsistente) => {
            const index = this.asistentes.findIndex(
              (a: any) => a._id === updatedAsistente._id
            );
            if (index > -1) this.asistentes[index] = updatedAsistente;
            const modalElement = document.getElementById(
              'editModal'
            ) as HTMLElement;
            bootstrap.Modal.getInstance(modalElement)?.hide();
            Swal.fire('Éxito', 'Asistente actualizado exitosamente', 'success');
          },
          error: () =>
            Swal.fire('Error', 'Error al actualizar asistente', 'error'),
        });
    } else {
      Swal.fire('Error', 'Por favor, complete todos los campos.', 'error');
    }
  }
  deleteAsistente(asistenteId: string) {
    Swal.fire({
      title: 'Eliminar Asistente',
      text: '¿Está seguro de que desea eliminar este asistente?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.asistentesService.deleteAsistente(asistenteId).subscribe({
          next: () => {
            this.asistentes = this.asistentes.filter(
              (a: any) => a._id !== asistenteId
            );
            Swal.fire(
              'Eliminado',
              'Asistente eliminado exitosamente',
              'success'
            );
          },
          error: () =>
            Swal.fire('Error', 'Error al eliminar asistente', 'error'),
        });
      }
    });
  }

  // ===== Excel =====
  uploadExcel(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: any) => {
      const binaryData = e.target.result;
      const workbook = XLSX.read(binaryData, { type: 'binary' });
      const sheetName = workbook.SheetNames[0];
      const sheetData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

      if (this.validateExcelData(sheetData)) {
        const dataWithCurso = sheetData.map((row: any) => ({
          ...row,
          curso: this.selectedCurso._id,
        }));
        this.sendBatchToServer(dataWithCurso);
      } else {
        Swal.fire('Error', 'El archivo no tiene el formato esperado.', 'error');
      }
    };
    reader.readAsBinaryString(file);
  }
  validateExcelData(data: any[]): boolean {
    return data.every((row) => row.cedula && row.nombre);
  }
  sendBatchToServer(data: any[]) {
    this.asistentesService.uploadExcel(data).subscribe({
      next: () => {
        Swal.fire('Éxito', 'Los asistentes han sido agregados.', 'success');
        this.obtenerAsistentes(this.selectedCurso._id);
      },
      error: () => {
        Swal.fire(
          'Error',
          'Ocurrió un error al cargar los asistentes.',
          'error'
        );
      },
    });
  }
  downloadAsistentesExcel() {
  // Usa los mismos filtros y el mismo orden que en la tabla
  const asistentes = this.filterAsistentes();
  if (!asistentes?.length) return;

  // Nombre de archivo
  const fecha = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const modo = this.sortMode === 'apellido' ? 'por-apellido' : 'por-nombre';
  const nombreArchivo = `Listado de asistentes - ${this.selectedCurso?.nombre || 'Curso'} - ${modo} - ${fecha}.xlsx`;

  // Mapea datos con el nombre ya transformado según el modo
  const data = asistentes.map((asistente) => {
    const totalAsist = (asistente.asistencias || 0) + (asistente.asistenciasInactivas || 0);
    const totalAdic  = (asistente.asistenciasAdicionales || 0);
    const totalDias  = this.selectedCurso?.diasActuales || 0;
    const pct = this.calcularPorcentajeAsistencia(totalAsist + totalAdic, totalDias);

    return {
      'Número de Cédula': asistente.cedula,
      'Nombre Completo': this.getNombreVisible(asistente.nombre), // ← respeta el modo de ordenamiento
      'Estado': asistente.estado ? 'Activo' : 'Inactivo',
      'Asistencias': totalAsist,
      'Inasistencias': asistente.inasistencias || 0,
      'Asistencias Adicionales': totalAdic,
      'Días de Clase': totalDias,
      'Porcentaje de Asistencia': `${pct}%`,
    };
  });

  // Crea hoja y ajusta anchos
  const worksheet = XLSX.utils.json_to_sheet(data);
  worksheet['!cols'] = [
    { wpx: 150 }, // cédula
    { wpx: 260 }, // nombre
    { wpx: 90  }, // estado
    { wpx: 110 }, // asistencias
    { wpx: 110 }, // inasistencias
    { wpx: 160 }, // asistencias adicionales
    { wpx: 110 }, // días de clase
    { wpx: 170 }, // porcentaje
  ];

  // Libro y descarga
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Asistentes');
  const excelBuffer: any = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  saveAs(blob, nombreArchivo);
}


  // ===== Filtros / Paginación =====
filterAsistentes() {
  let filtrados = this.asistentes.filter(
    (a: any) =>
      a.cedula.includes(this.searchTerm) ||
      a.nombre.toLowerCase().includes(this.searchTerm.toLowerCase())
  );

  filtrados = filtrados.sort((a, b) => {
    const nombreA = this.getNombreVisible(a.nombre);
    const nombreB = this.getNombreVisible(b.nombre);
    return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' });
  });

  return filtrados;
}


  currentPage = 1;
  itemsPerPage = 10;

  get totalPages(): number {
    return Math.ceil(this.filterAsistentes().length / this.itemsPerPage);
  }
  get paginatedAsistentes() {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    const end = start + this.itemsPerPage;
    return this.filterAsistentes().slice(start, end);
  }
  changePage(page: number) {
    if (page >= 1 && page <= this.totalPages) this.currentPage = page;
  }

  // ===== Util =====
  calcularPorcentajeAsistencia(
    asistencias: number,
    totalDiasClase: number
  ): number {
    if (!totalDiasClase) return 0;

    const porcentaje = Math.round((asistencias / totalDiasClase) * 100);

    // asegurar que no pase de 100
    return Math.min(porcentaje, 100);
  }

  cursosDestino: any[] = [];
  selectedAsistenteToMove: any = null;
  selectedNuevoCursoId: string = '';
  openCambiarCursoModal(asistente: any) {
    this.selectedAsistenteToMove = asistente;

    // intenta varias llaves por si cambia el nombre
    const keys = ['cursosDestino', 'cursos', 'cursosDisponibles'];
    let raw: string | null = null;
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v) {
        raw = v;
        break;
      }
    }

    let arr: any[] = [];
    try {
      arr = raw ? JSON.parse(raw) : [];
    } catch {
      arr = [];
    }
    if (!Array.isArray(arr)) arr = [];

    // evita listar el curso actual
    const actualId = this.selectedCurso?._id;
    this.cursosDestino = arr
      .map((c: any) => ({ ...c, _id: c._id ?? c.id })) // normaliza id
      .filter((c: any) => c?._id && c.nombre && c._id !== actualId);

    this.selectedNuevoCursoId = this.cursosDestino[0]?._id ?? '';

    const el = document.getElementById('cambiarCursoModal') as HTMLElement;
    const modal = new bootstrap.Modal(el, { backdrop: false, keyboard: true });
    modal.show();
  }
  confirmarCambioCurso() {
    if (!this.selectedAsistenteToMove || !this.selectedNuevoCursoId) return;

    const nuevo = this.cursosDestino.find(
      (c) => c._id === this.selectedNuevoCursoId
    );

    const payload = {
      estudiante: {
        id: this.selectedAsistenteToMove._id ?? null,
        cedula: this.selectedAsistenteToMove.cedula,
        nombre: this.selectedAsistenteToMove.nombre,
        cursoActualId: this.selectedCurso?._id ?? null,
        cursoActualNombre: this.selectedCurso?.nombre ?? null,
      },
      nuevoCurso: {
        id: this.selectedNuevoCursoId,
        nombre: nuevo?.nombre ?? null,
      },
    };

    console.log('>>> CAMBIAR DE CURSO (solo imprime):', payload);

    const el = document.getElementById('cambiarCursoModal') as HTMLElement;
    bootstrap.Modal.getInstance(el)?.hide();
    this.enviarCambioCursoMin();
  }

  /** Envía SOLO { cedula, cursoId } usando lo seleccionado en el modal */
  enviarCambioCursoMin(): void {
    const cedula = this.selectedAsistenteToMove?.cedula;
    const cursoId = this.selectedNuevoCursoId; // _id del nuevo curso

    if (!cedula || !cursoId) {
      console.warn('Falta cédula o cursoId para cambiar de curso.');
      return;
    }

    const payload = { cedula, cursoId };
    console.log('>>> CAMBIO DE CURSO (mínimo):', payload);

    // Aquí harás tu llamada real:
    this.asistentesService.cambiarCurso(payload).subscribe({
      next: () => {
        Swal.fire(
          'Éxito',
          'El curso ha sido cambiado exitosamente.',
          'success'
        );

        //si da true elimina
        this.asistentes = this.asistentes.filter(
          (a) => a._id !== this.selectedAsistenteToMove._id
        );
        // reset
        this.selectedAsistenteToMove = null;
        this.selectedNuevoCursoId = '';
      },
      error: (error) => {
        console.error(error);
        Swal.fire('Error', 'Ocurrió un error al cambiar el curso.', 'error');
        // reset
        this.selectedAsistenteToMove = null;
        this.selectedNuevoCursoId = '';
      },
    });
  }

  async migrarCursos() {
    const confirm = await Swal.fire({
      title: '¿Mover todos los asistentes?',
      html: `
      <div style="text-align:left">
        <p>Esta acción hará lo siguiente:</p>
        <ul style="margin:0;padding-left:1.2rem">
          <li>Copiará <b>todos</b> los asistentes a <b>asistentes_migrados</b>.</li>
          <li>Luego <b>eliminará</b> los asistentes de la lista actual para liberar cupos.</li>

        </ul>
        <p style="margin-top:.5rem"><b>Es irreversible.</b></p>
      </div>
    `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, mover ahora',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
      focusCancel: true,
      confirmButtonColor: '#e11d48', // rose-600
      cancelButtonColor: '#4b5563', // gray-600
      backdrop: 'rgba(0,0,0,.4)',
    });

    if (!confirm.isConfirmed) return;

    // Loading mientras se migra
    Swal.fire({
      title: 'Migrando…',
      html: 'No cierres esta ventana.',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading(),
    });

    // Ajusta la URL si usas un prefijo/base distinto
    this.asistentesService.migrarCursoPorId(this.selectedCurso._id).subscribe({
      next: () => {
        Swal.fire({
          title: '¡Listo!',
          text: 'Los asistentes de migraron de forma correcta',
          icon: 'success',
          confirmButtonText: 'Entendido',
          confirmButtonColor: '#16a34a', // green-600
        });
      },
      error: (error) => {
        Swal.fire({
          title: 'Ups, algo salió mal',
          text: 'Ocurrio un error al mover los estudiantes',
          icon: 'error',
          confirmButtonText: 'Cerrar',
          confirmButtonColor: '#ef4444', // red-500
        });
      },
    });
  }

getDiasRestantes(asistente: any, curso: any): number {
  const dias = curso?.diasActuales || 0;
  const totalAsistencias =
    (asistente.asistencias || 0) +
    (asistente.asistenciasInactivas || 0) +
    (asistente.asistenciasAdicionales || 0);

  return Math.max(dias - totalAsistencias, 0);
}



// Set para manejar checks
selectedCursosIds = new Set<string>();

openSeleccionCursosModal(asistente: any) {
  this.selectedAsistenteToMove = asistente;

  // ✅ cursos disponibles: usa localStorage 'cursos' (ya lo guardas en CursosVisor)
  let arr: any[] = [];
  try {
    arr = JSON.parse(localStorage.getItem('cursos') || '[]');
  } catch {
    arr = [];
  }
  if (!Array.isArray(arr)) arr = [];

  this.cursosDestino = arr.map((c: any) => ({ ...c, _id: c._id ?? c.id }))
                          .filter((c: any) => c?._id && c?.nombre);

  // ✅ carga selección inicial desde asistente (nuevo y legacy)
  this.selectedCursosIds.clear();

  // nuevo: cursos[]
  if (Array.isArray(asistente?.cursos)) {
    asistente.cursos.forEach((id: any) => this.selectedCursosIds.add(String(id)));
  }

  // legacy: curso (string u objeto)
  if (asistente?.curso) {
    const legacyId = typeof asistente.curso === 'string' ? asistente.curso : asistente?.curso?._id;
    if (legacyId) this.selectedCursosIds.add(String(legacyId));
  }

  // (opcional) asegúrate que el curso actual esté marcado por defecto
  if (this.selectedCurso?._id) this.selectedCursosIds.add(String(this.selectedCurso._id));

  const el = document.getElementById('seleccionarCursosModal') as HTMLElement;
  const modal = new bootstrap.Modal(el, { backdrop: false, keyboard: true });
  modal.show();
}

isCursoMarcado(id: string): boolean {
  return this.selectedCursosIds.has(String(id));
}

toggleCursoMarcado(id: string, ev: Event) {
  const checked = (ev.target as HTMLInputElement).checked;
  const key = String(id);
  if (checked) this.selectedCursosIds.add(key);
  else this.selectedCursosIds.delete(key);
}

guardarCursosSeleccionados() {
  const asistenteId = this.selectedAsistenteToMove?.cedula;
  if (!asistenteId) return;

  const cursos = Array.from(this.selectedCursosIds);

  // ✅ NUEVO servicio: actualiza cursos[]
  console.log('Actualizar cursos del asistente', asistenteId, cursos);

  this.asistentesService.actualizarCursosAsistente(asistenteId, cursos).subscribe({
    next: (updated: any) => {
      Swal.fire('Éxito', 'Cursos actualizados correctamente', 'success');

      // actualiza en la lista local para que la UI quede consistente
      const idx = this.asistentes.findIndex((a: any) => a._id === asistenteId);
      if (idx > -1) {
        this.asistentes[idx] = { ...this.asistentes[idx], cursos: updated?.cursos ?? cursos };
      }

      const el = document.getElementById('seleccionarCursosModal') as HTMLElement;
      bootstrap.Modal.getInstance(el)?.hide();

      this.selectedAsistenteToMove = null;
      this.selectedCursosIds.clear();
    },
    error: (error) => {
      console.error(error);
      Swal.fire('Error', 'Ocurrió un error al actualizar los cursos.', 'error');
    },
  });
}

}
