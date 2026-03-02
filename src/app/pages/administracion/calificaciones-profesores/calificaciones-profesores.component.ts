import { Component, inject, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EvaluacionesService } from '../../../services/evaluaciones.service';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-calificaciones-profesores',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calificaciones-profesores.component.html',
})
export class CalificacionesProfesoresComponent implements OnInit {

  private service = inject(EvaluacionesService);

  // ================= CHARTS =================
  chartPromedioCurso: any;
  chartPromedioProfesor: any;

  @ViewChild('chartCursoCanvas') chartCursoRef?: ElementRef;
  @ViewChild('chartProfesorCanvas') chartProfesorRef?: ElementRef;

  // ================= VISTA =================
  vista: 'listado' | 'detalle' = 'listado';

  evaluaciones: any[] = [];
  calificaciones: any[] = [];
  evaluacionSeleccionada: any = null;

  // ================= FILTROS =================
  filtroCurso = '';
  filtroEstudiante = '';
  filtroProfesor = '';

  // ================= PAGINACIÓN =================
  paginaActual = 1;
  itemsPorPagina = 20;
  opcionesPorPagina = [20, 50, 100];

  // ================= MODAL =================
  modalEvaluacionOpen = false;

  nuevaEvaluacion: any = {
    _id: null,
    nombre: '',
    fechaInicio: '',
    fechaFin: '',
    observacion: '',
    activa: true,
  };

  // ================= INIT =================
  ngOnInit() {
    this.cargarEvaluaciones();
  }

  cargarEvaluaciones() {
    this.service.obtenerEvaluaciones().subscribe(res => {
      this.evaluaciones = res;
    });
  }

  // ================= CRUD =================

  guardarEvaluacion() {
    if (this.nuevaEvaluacion._id) {
      this.service.actualizarEvaluacion(
        this.nuevaEvaluacion._id,
        this.nuevaEvaluacion
      ).subscribe(() => {
        this.cargarEvaluaciones();
        this.cerrarModalEvaluacion();
      });
    } else {
      this.service.crearEvaluacion(this.nuevaEvaluacion)
        .subscribe(() => {
          this.cargarEvaluaciones();
          this.cerrarModalEvaluacion();
        });
    }
  }

  abrirModalNueva() {
    this.nuevaEvaluacion = {
      _id: null,
      nombre: '',
      fechaInicio: '',
      fechaFin: '',
      observacion: '',
      activa: true,
    };
    this.modalEvaluacionOpen = true;
  }

  abrirModalEditar(e: any) {
    this.nuevaEvaluacion = { ...e };
    this.modalEvaluacionOpen = true;
  }

  cerrarModalEvaluacion() {
    this.modalEvaluacionOpen = false;
  }

  // ================= DETALLE =================

  entrarEvaluacion(e: any) {
    this.evaluacionSeleccionada = e;
    this.vista = 'detalle';
    this.paginaActual = 1;
    this.cargarCalificaciones();
  }

  volver() {
    this.vista = 'listado';
    this.evaluacionSeleccionada = null;
    this.calificaciones = [];
    this.destroyCharts();
  }

  cargarCalificaciones() {
    this.service.obtenerCalificaciones({
      evaluacionId: this.evaluacionSeleccionada._id
    }).subscribe(res => {

      this.calificaciones = res.map((item: any) => ({
        ...item,
        cursoNombre: item.cursoNombre?.replace(/\s+/g, ' ').trim() || ''
      }));

      setTimeout(() => {
        this.generarGraficos();
      });
    });
  }

  // ================= FILTROS =================

  get calificacionesFiltradas() {
    const data = this.calificaciones.filter(c =>
      (this.filtroCurso ? c.cursoNombre === this.filtroCurso : true) &&
      c.estudianteNombre.toLowerCase().includes(this.filtroEstudiante.toLowerCase()) &&
      (this.filtroProfesor ? c.profesorNombre === this.filtroProfesor : true)
    );

    return data;
  }

  get cursosUnicos(): string[] {
    return [...new Set(this.calificaciones.map(c => c.cursoNombre))];
  }

  get profesoresUnicos(): string[] {
    return [...new Set(this.calificaciones.map(c => c.profesorNombre))];
  }

  // ================= PAGINACIÓN =================

  get calificacionesPaginadas() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    return this.calificacionesFiltradas.slice(inicio, inicio + this.itemsPorPagina);
  }

  get totalPaginas(): number {
    return Math.ceil(this.calificacionesFiltradas.length / this.itemsPorPagina) || 1;
  }

  cambiarPagina(p: number) {
    if (p >= 1 && p <= this.totalPaginas) {
      this.paginaActual = p;
    }
  }

  cambiarItemsPorPagina() {
    this.paginaActual = 1;
  }

  // ================= EXCEL =================

  descargarExcel() {

    const data = this.calificacionesFiltradas.map(c => ({
      Estudiante: c.estudianteNombre,
      Cedula: c.estudianteCedula,
      Calificacion: c.calificacion,
      Profesor: c.profesorNombre,
      Curso: c.cursoNombre,
      Observacion: c.observacion,
      Fecha: c.fecha
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = {
      Sheets: { Calificaciones: worksheet },
      SheetNames: ['Calificaciones']
    };

    const excelBuffer = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array'
    });

    const blob = new Blob([excelBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });

    saveAs(blob, 'calificaciones.xlsx');
  }

  // ================= CHARTS =================

  generarGraficos() {

    if (!this.chartCursoRef || !this.chartProfesorRef) return;

    const datos = this.calificacionesFiltradas;
    if (!datos.length) return;

    this.destroyCharts();

    // ===== PROMEDIO POR CURSO =====
    const cursosMap: any = {};
    datos.forEach(c => {
      if (!cursosMap[c.cursoNombre]) cursosMap[c.cursoNombre] = [];
      cursosMap[c.cursoNombre].push(Number(c.calificacion));
    });

    const cursosLabels = Object.keys(cursosMap);
    const cursosPromedios = cursosLabels.map(curso =>
      cursosMap[curso].reduce((a: number, b: number) => a + b, 0) / cursosMap[curso].length
    );

    this.chartPromedioCurso = new Chart(
      this.chartCursoRef.nativeElement,
      {
        type: 'bar',
        data: {
          labels: cursosLabels,
          datasets: [{
            label: 'Promedio por Curso',
            data: cursosPromedios
          }]
        }
      }
    );

    // ===== PROMEDIO POR PROFESOR =====
    const profesorMap: any = {};
    datos.forEach(c => {
      if (!profesorMap[c.profesorNombre]) profesorMap[c.profesorNombre] = [];
      profesorMap[c.profesorNombre].push(Number(c.calificacion));
    });

    const profesorLabels = Object.keys(profesorMap);
    const profesorPromedios = profesorLabels.map(p =>
      profesorMap[p].reduce((a: number, b: number) => a + b, 0) / profesorMap[p].length
    );

    this.chartPromedioProfesor = new Chart(
      this.chartProfesorRef.nativeElement,
      {
        type: 'bar',
        data: {
          labels: profesorLabels,
          datasets: [{
            label: 'Promedio por Profesor',
            data: profesorPromedios
          }]
        }
      }
    );

    // ===== PASTEL APROBADOS VS REPROBADOS =====

const aprobados = this.totalAprobados;
const reprobados = this.totalReprobados;

this.chartPastel = new Chart(
  this.chartPastelRef!.nativeElement,
  {
    type: 'pie',
    data: {
      labels: ['Aprobados', 'Reprobados'],
      datasets: [{
        data: [aprobados, reprobados]
      }]
    },
    options: {
      plugins: {
        tooltip: {
          callbacks: {
            label: function(context: any) {
              const total = aprobados + reprobados;
              const value = context.raw;
              const porcentaje = ((value / total) * 100).toFixed(1);
              return `${context.label}: ${value} (${porcentaje}%)`;
            }
          }
        }
      }
    }
  }
);

  }

  destroyCharts() {
    if (this.chartPromedioCurso) this.chartPromedioCurso.destroy();
    if (this.chartPromedioProfesor) this.chartPromedioProfesor.destroy();
    if (this.chartPastel) this.chartPastel.destroy();

  }

  get promedioGeneral(): number {
  if (!this.calificacionesFiltradas.length) return 0;

  const total = this.calificacionesFiltradas
    .reduce((acc, c) => acc + Number(c.calificacion), 0);

  return total / this.calificacionesFiltradas.length;
}

get totalAprobados(): number {
  return this.calificacionesFiltradas
    .filter(c => Number(c.calificacion) >= 3).length;
}

get totalReprobados(): number {
  return this.calificacionesFiltradas
    .filter(c => Number(c.calificacion) < 3).length;
}

@ViewChild('chartPastelCanvas') chartPastelRef?: ElementRef;
chartPastel: any;




}
