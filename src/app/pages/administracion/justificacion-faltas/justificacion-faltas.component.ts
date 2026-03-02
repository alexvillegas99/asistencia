import { AuthService } from './../../../services/auth.service';
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { JustificacionFaltasService } from '../../../services/justificacion-faltas.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-justificacion-faltas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './justificacion-faltas.component.html'
})
export class JustificacionFaltasComponent {

  cedula = '';

  resultadosBusqueda: any[] = [];
  mostrarListaEstudiantes = false;

  asistente: any = null;
  cursos: any[] = [];
  cursoSeleccionado: any = null;

  faltas: string[] = [];
  resumen: any = null;
  registros: any[] = [];

  constructor(
    private service: JustificacionFaltasService,
    private readonly authService: AuthService
  ) {}

  // ============================
  // BUSCAR GENERAL
  // ============================
  buscarCedula() {

    if (!this.cedula.trim()) {
      Swal.fire('Atención', 'Ingrese un valor válido', 'warning');
      return;
    }

    this.reset();

    Swal.fire({
      title: 'Buscando estudiante',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.service.getAsistenteGeneral(this.cedula).subscribe({
      next: (res: any[]) => {

        Swal.close();

        if (!res || res.length === 0) {
          Swal.fire('No encontrado', 'No existen coincidencias', 'warning');
          return;
        }

        if (res.length === 1) {
          this.cargarEstudiante(res[0]);
          return;
        }

        this.resultadosBusqueda = res;
        this.mostrarListaEstudiantes = true;
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err?.error?.message ?? 'Error al buscar',
          'error'
        );
      }
    });
  }

  // ============================
  // CARGAR ESTUDIANTE
  // ============================
  cargarEstudiante(estudiante: any) {

    this.mostrarListaEstudiantes = false;
    this.asistente = estudiante;
    this.cursos = estudiante.cursos ?? [];

    if (this.cursos.length === 0) {
      Swal.fire('Sin cursos', 'El estudiante no tiene cursos asignados', 'info');
      return;
    }

    if (this.cursos.length > 0) {
  this.seleccionarCurso(this.cursos[0]);
}
  }

  // ============================
  // CAMBIO DE CURSO
  // ============================
  onCursoChange(event: Event) {
    const select = event.target as HTMLSelectElement;
    const index = Number(select.value);
    this.seleccionarCurso(this.cursos[index]);
  }

  seleccionarCurso(curso: any) {

    if (!curso) return;

    this.cursoSeleccionado = curso;

    Swal.fire({
      title: 'Cargando asistencias',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.service.getAsistencias(this.asistente.cedula, curso._id).subscribe({
      next: (res) => {

        this.faltas = res.faltas?.diasFaltados ?? [];
        this.resumen = res.resumen ?? null;
        this.registros = res.registros ?? [];

        Swal.close();

        if (this.faltas.length === 0) {
          Swal.fire({
            icon: 'success',
            title: 'Sin faltas',
            text: 'El estudiante no tiene faltas pendientes'
          });
        }
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err?.error?.message ?? 'Error al obtener asistencias',
          'error'
        );
      }
    });
  }

  // ============================
  // JUSTIFICAR
  // ============================
  justificar(fecha: string) {

    if (!this.cursoSeleccionado) return;

    Swal.fire({
      title: 'Justificar falta',
      html: `
        <p class="mb-2">Fecha: <b>${fecha}</b></p>
        <textarea
          id="observacion"
          class="swal2-textarea"
          placeholder="Ingrese la observación (obligatoria)"
        ></textarea>
      `,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Justificar',
      confirmButtonColor: '#16a34a',
      preConfirm: () => {
        const observacion = (
          document.getElementById('observacion') as HTMLTextAreaElement
        )?.value?.trim();

        if (!observacion) {
          Swal.showValidationMessage('La observación es obligatoria');
          return;
        }

        return { observacion };
      }
    }).then((result) => {

      if (!result.isConfirmed) return;

      const { observacion } = result.value;

      Swal.fire({
        title: 'Procesando',
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading()
      });

      this.service.justificarFalta({
        cedula: this.asistente.cedula,
        cursoId: this.cursoSeleccionado._id,
        fecha,
        observacion,
        usuario: this.authService.user.nombre
      }).subscribe({
        next: () => {

          this.faltas = this.faltas.filter(f => f !== fecha);

          Swal.fire({
            icon: 'success',
            title: 'Falta justificada',
            timer: 1500,
            showConfirmButton: false
          });
        },
        error: (err) => {
          Swal.fire(
            'Error',
            err?.error?.message ?? 'No se pudo justificar',
            'error'
          );
        }
      });
    });
  }

  // ============================
  // RESET
  // ============================
  private reset() {
    this.resultadosBusqueda = [];
    this.mostrarListaEstudiantes = false;
    this.asistente = null;
    this.cursos = [];
    this.cursoSeleccionado = null;
    this.faltas = [];
    this.resumen = null;
    this.registros = [];
  }
}
