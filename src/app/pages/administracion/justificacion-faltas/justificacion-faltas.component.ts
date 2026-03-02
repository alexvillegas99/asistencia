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
  asistente: any = null;
  cursos: any[] = [];
  cursoSeleccionado: any = null;
  faltas: string[] = [];
  resumen: any = null;
  registros: any[] = [];

  constructor(private service: JustificacionFaltasService,
    private readonly authService: AuthService
  ) {
    console.log(this.authService.user.email)
  }

  // ============================
  // BUSCAR CÉDULA
  // ============================
  buscarCedula() {
    if (!this.cedula.trim()) {
      Swal.fire('Atención', 'Ingrese una cédula válida', 'warning');
      return;
    }

    this.reset();

    Swal.fire({
      title: 'Buscando estudiante',
      text: 'Espere un momento...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.service.getAsistentePorCedula(this.cedula).subscribe({
      next: (res) => {
        if (!res) {
          Swal.fire('No encontrado', 'No existe un estudiante con esa cédula', 'warning');
          return;
        }

        this.asistente = res;
        this.cursos = Array.isArray(res.cursos) ? res.cursos : [];

        if (this.cursos.length === 0) {
          Swal.fire('Sin cursos', 'El estudiante no tiene cursos asignados', 'info');
          return;
        }

        // 👉 Si solo tiene 1 curso, se selecciona automáticamente

          this.seleccionarCurso(this.cursos[0]);


        Swal.close();
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err?.error?.message ?? 'Error al buscar el estudiante',
          'error'
        );
      }
    });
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
      text: 'Consultando información del curso...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.service.getAsistencias(this.cedula, curso._id).subscribe({
      next: (res) => {
        console.log(res)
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
  // JUSTIFICAR FALTA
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
    cancelButtonText: 'Cancelar',
    confirmButtonColor: '#16a34a',
    cancelButtonColor: '#6b7280',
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
      text: 'Justificando falta...',
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading()
    });

    this.service.justificarFalta({
      cedula: this.cedula,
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
          text: 'La falta fue justificada correctamente',
          timer: 1800,
          showConfirmButton: false
        });
      },
      error: (err) => {
        Swal.fire(
          'Error',
          err?.error?.message ?? 'No se pudo justificar la falta',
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
    this.asistente = null;
    this.cursos = [];
    this.cursoSeleccionado = null;
    this.faltas = [];
    this.resumen = null;
    this.registros = [];
  }
}
