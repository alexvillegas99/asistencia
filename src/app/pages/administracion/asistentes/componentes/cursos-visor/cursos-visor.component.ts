import { CursoService } from './../../../../../services/curso.service';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import * as bootstrap from 'bootstrap';
import Swal from 'sweetalert2';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../../../services/auth.service';
import { Router } from '@angular/router';
import { AsistentesService } from '../../../../../services/asistentes.service';

@Component({
  selector: 'app-cursos-visor',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './cursos-visor.component.html',
  styleUrls: ['./cursos-visor.component.scss'],
})
export class CursosVisorComponent implements OnInit {

  cursoSeleccionado = new CustomEvent<any>('cursoSeleccionado');

  // ===== Estado =====
  cursos: any[] = [];
  selectedCurso: any | null = null; // sólo local para resaltar visual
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
  constructor(
    private readonly cursoService: CursoService,
    public readonly authService: AuthService,
    private readonly router: Router,
    private readonly asistentesService: AsistentesService
  ) {
    console.log(this.authService.user);


    if (this.authService.user.rol === 'ADMIN') {
      this.agregar = true;
      this.migrar = true;
    }
  }

  ngOnInit(): void {
    this.obtenerCursos();
  }

  // ===== Helpers Badges Demo =====
  generateRandomBadges(): string[] {
    const count = Math.floor(Math.random() * 2) + 4; // 4 o 5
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

  // ===== Modales Curso =====
  openAddCursoModal() {
    const modalElement = document.getElementById(
      'addCursoModal'
    ) as HTMLElement;
    const modal = new bootstrap.Modal(modalElement, {
      backdrop: false,
      keyboard: true,
    });
    modal.show();
  }
  addCurso() {
    if (this.newCurso.nombre) {
      this.cursoService.addCurso(this.newCurso).subscribe({
        next: (curso) => {
          this.cursos.unshift(curso);
          const modalElement = document.getElementById(
            'addCursoModal'
          ) as HTMLElement;
          bootstrap.Modal.getInstance(modalElement)?.hide();
          Swal.fire('Éxito', 'Curso agregado exitosamente', 'success');
          this.newCurso = { nombre: '', estado: 'Activo' };
        },
        error: () => Swal.fire('Error', 'Error al agregar curso', 'error'),
      });
    }
  }
  confirmEditCurso(curso: any, event: Event) {
    event.stopPropagation();
    this.cursoService.getCurso(curso._id).subscribe({
      next: (c) => {
        this.editingCurso = { ...c };
        const modalElement = document.getElementById(
          'editCursoModal'
        ) as HTMLElement;
        const modal = new bootstrap.Modal(modalElement, {
          backdrop: false,
          keyboard: true,
        });
        modal.show();
      },
      error: (error) => {
        console.error(error);
        Swal.fire('Error', 'Ocurrió un error al obtener el curso.', 'error');
      },
    });
  }
  saveCursoChanges(): void {
    if (this.editingCurso.nombre && this.editingCurso.estado) {
      console.log(this.editingCurso, 'editingCurso');
      this.cursoService
        .updateCurso(this.editingCurso._id, this.editingCurso)
        .subscribe({
          next: (updatedCurso) => {
            const index = this.cursos.findIndex(
              (curso: any) => curso.id === updatedCurso.id
            );
            if (index > -1) this.cursos[index] = updatedCurso;
            const modalElement = document.getElementById(
              'editCursoModal'
            ) as HTMLElement;
            bootstrap.Modal.getInstance(modalElement)?.hide();
            Swal.fire(
              'Éxito',
              'El curso ha sido actualizado exitosamente.',
              'success'
            );
          },
          error: (error) => {
            console.error(error);
            Swal.fire(
              'Error',
              'Ocurrió un error al actualizar el curso.',
              'error'
            );
          },
        });
    } else {
      Swal.fire('Error', 'Por favor, complete todos los campos.', 'error');
    }
  }
  confirmDeleteCurso(cursoId: string, event: Event) {
    event.stopPropagation();
    Swal.fire({
      title: 'Eliminar Curso',
      text: '¿Está seguro de que desea eliminar este curso? Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) this.deleteCurso(cursoId);
    });
  }
  deleteCurso(cursoId: string) {
    this.cursoService.deleteCurso(cursoId).subscribe({
      next: () => {
        this.cursos = this.cursos.filter((curso: any) => curso._id !== cursoId);
        Swal.fire(
          'Eliminado',
          'El curso ha sido eliminado exitosamente.',
          'success'
        );
      },
      error: (error) => {
        console.error(error);
        Swal.fire('Error', 'Ocurrió un error al eliminar el curso.', 'error');
      },
    });
  }


  shrinkItems(_item?: any) {}

  get cursosFiltrados(): any[] {
    const q = this.norm(this.searchTerm || '');
    if (!q) return this.cursos;
    return this.cursos.filter((c) => this.norm(c?.nombre || '').includes(q));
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


    Swal.fire({
      title: 'Migrando…',
      html: 'No cierres esta ventana.',
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => Swal.showLoading(),
    });


    this.asistentesService.migrarTodos().subscribe({
      next: () => {
        Swal.fire({
          title: '¡Listo!',
          text: 'Los asistentes de migraron de forma correcta',
          icon: 'success',
          confirmButtonText: 'Entendido',
          confirmButtonColor: '#16a34a',
        });
      },
      error: (error) => {
        Swal.fire({
          title: 'Ups, algo salió mal',
          text: 'Ocurrio un error al mover los estudiantes',
          icon: 'error',
          confirmButtonText: 'Cerrar',
          confirmButtonColor: '#ef4444',
        });
      },
    });
  }


  private fileToDataURL(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }


  async onImageSelected(event: Event, target: 'new' | 'edit') {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;

    const file = input.files[0];


    const maxSizeMB = 5;
    if (file.size > maxSizeMB * 1024 * 1024) {
      Swal.fire('Imagen muy grande', `Máximo ${maxSizeMB}MB`, 'warning');
      input.value = '';
      return;
    }

    try {
      const dataURL = await this.fileToDataURL(file);


      const base64Only = dataURL.replace(/^data:.+;base64,/, '');
      const mime = dataURL.substring(
        dataURL.indexOf(':') + 1,
        dataURL.indexOf(';')
      );


      if (target === 'new') {
        this.newCurso.imagen = dataURL;
      } else {
        this.editingCurso.imagen = dataURL;
      }
    } catch (err) {
      console.error(err);
      Swal.fire('Error', 'No se pudo leer la imagen', 'error');
    }
  }

modoBusqueda = false;
terminoBusqueda = '';
resultadosBusqueda: any[] = [];

// Normaliza para comparar sin tildes y en minúsculas
private norm(s: any): string {
  return (s ?? '')
    .toString()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

private buildIndex(): any[] {
  const out: any[] = [];
  const lista = Array.isArray(this.cursos) ? this.cursos : [];
  for (const c of lista) {
    const asistentes = Array.isArray(c.asistentes) ? c.asistentes : [];
    for (const a of asistentes) {
      out.push({
        ...a,
        cursoId: c._id || c.id,
        cursoNombre: c.nombre || c.fullname || c.shortname || '—',
      });
    }
  }
  return out;
}



downloadQr(item: any) {
  if (typeof this['downloadQr'] === 'function') {
    this['downloadQr'](item);
  }
}


errorBusqueda = '';
cargandoBusqueda = false;
// Buscar en backend global (usa tu servicio real)
buscarGlobal() {
  this.errorBusqueda = '';
  const q = (this.terminoBusqueda || '').trim();
  if (!q) {
    this.resultadosBusqueda = [];
    return;
  }
  this.cargandoBusqueda = true;

  this.asistentesService.getAsistenciasGlobal(q).subscribe({
    next: (res: any[]) => {
      // res viene como el JSON que mostraste
      this.resultadosBusqueda = Array.isArray(res) ? res : [];
      this.cargandoBusqueda = false;
    },
    error: () => {
      this.errorBusqueda = 'No se pudo completar la búsqueda.';
      this.resultadosBusqueda = [];
      this.cargandoBusqueda = false;
    },
  });
}

limpiarBusqueda() {
  this.terminoBusqueda = '';
  this.resultadosBusqueda = [];
  this.errorBusqueda = '';
}

irAlCurso(curso?: any) {
  console.log(curso)
  if (!curso) return;
    localStorage.setItem('selectedCurso', JSON.stringify(curso));
  this.router.navigate(['/cursos', curso._id, 'asistentes']);
}

// Reutilizamos helpers que ya tienes:
calcularPorcentajeAsistencia(asistencias: number, totalDiasClase: number): number {
  if (!totalDiasClase) return 0;
  return Math.min(Math.round((asistencias / totalDiasClase) * 100), 100);
}


}
