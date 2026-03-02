import { Component, HostListener, OnInit, ViewChild, ElementRef, AfterViewChecked ,AfterViewInit} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import { RatingsService } from '../ratings.service';
import { Chart, ChartConfiguration, ChartData, ChartType,registerables } from 'chart.js';
Chart.register(...registerables);


@Component({
  selector: 'app-ratings-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ratings-dashboard.component.html',
})
export class RatingsDashboardComponent implements OnInit, AfterViewInit  {


  @ViewChild('chartPastel') chartPastelRef!: ElementRef;
@ViewChild('promedioCanvas') promedioCanvas!: ElementRef<HTMLCanvasElement>;
@ViewChild('distribucionCanvas') distribucionCanvas!: ElementRef<HTMLCanvasElement>;

  chartBarras: any;
  chartPastel: any;

  ratings: any[] = [];
  filtered: any[] = [];

  total = 0;
  promedio = 0;
  altas = 0;

  from = '';
  to = '';

  correosDisponibles: string[] = [];
  correosSeleccionados: string[] = [];
  correoDropdownAbierto = false;

  // PAGINACIÓN
  paginaActual = 1;
  itemsPorPagina = 10;
  opcionesPorPagina = [10, 20, 50];

  constructor(private readonly service: RatingsService) {}


  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.service.getAll().subscribe(res => {
      this.ratings = res ?? [];
      this.initCorreos(this.ratings);
      this.aplicarFiltros();
    });
  }

  filtrar() {
    if (!this.from || !this.to) return;
    this.service.getByDate(this.from, this.to).subscribe(res => {
      this.ratings = res ?? [];
      this.initCorreos(this.ratings);
      this.aplicarFiltros();
    });
  }

  reset() {
    this.from = '';
    this.to = '';
    this.correosSeleccionados = [];
    this.cargar();
  }

  initCorreos(data: any[]) {
    this.correosDisponibles = Array.from(new Set(data.map(r => r.usuario).filter(Boolean))).sort();
  }

aplicarFiltros() {

  this.filtered = this.correosSeleccionados.length
    ? this.ratings.filter(r => this.correosSeleccionados.includes(r.usuario))
    : [...this.ratings];

  this.calcularMetricas();

  this.generarGraficos();

}



  descargarExcel() {
    const rows = this.filtered.map(r => ({
      Usuario: r.usuario,
      Calificación: r.calificacion,
      Observación: r.observacion ?? '',
      Fecha: r.createdAt,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Calificaciones');
    XLSX.writeFile(wb, `calificaciones_${this.from || 'all'}_${this.to || 'all'}.xlsx`);
  }

private calcularMetricas(): void {

  this.total = this.filtered.length;

  if (!this.filtered.length) {
    this.promedio = 0;
    this.altas = 0;
    this.promediosPorProfesor = [];
    return;
  }

  // ===== MÉTRICAS GLOBALES =====
  const sumaGlobal = this.filtered.reduce(
    (acc, r) => acc + Number(r.calificacion || 0),
    0
  );

  this.promedio = sumaGlobal / this.filtered.length;
  this.altas = this.filtered.filter(r => Number(r.calificacion) >= 4).length;

  // ===== AGRUPACIÓN POR PROFESOR =====
  const agrupado = this.filtered.reduce((acc: Record<string, any[]>, r) => {
    const usuario = r.usuario || 'Sin nombre';
    if (!acc[usuario]) acc[usuario] = [];
    acc[usuario].push(r);
    return acc;
  }, {});

  this.promediosPorProfesor = Object.entries(agrupado)
    .map(([usuario, items]) => {

      const suma = items.reduce(
        (acc, r) => acc + Number(r.calificacion || 0),
        0
      );

      const promedio = suma / items.length;
      const altas = items.filter(r => Number(r.calificacion) >= 4).length;

      return {
        usuario,
        promedio,
        total: items.length,
        altas
      };
    })
    .sort((a, b) => b.promedio - a.promedio);

}
promediosPorProfesor: {
  usuario: string;
  promedio: number;
  total: number;
  altas: number;
}[] = [];
@ViewChild('chartProfesores') chartProfesoresRef!: ElementRef<HTMLCanvasElement>;
chartProfesores: any;


  // ================= MULTISELECT =================
  toggleCorreoDropdown() { this.correoDropdownAbierto = !this.correoDropdownAbierto; }
toggleCorreo(correo: string) {
  if (this.correosSeleccionados.includes(correo)) {
    this.correosSeleccionados = this.correosSeleccionados.filter(c => c !== correo);
  } else {
    this.correosSeleccionados.push(correo);
  }
  this.aplicarFiltros();
}

  quitarCorreo(correo: string) { this.correosSeleccionados = this.correosSeleccionados.filter(c => c !== correo); this.aplicarFiltros(); }

  @HostListener('document:click', ['$event'])
  closeDropdown(event: MouseEvent) {
    if (!(event.target as HTMLElement).closest('.correo-select')) this.correoDropdownAbierto = false;
  }

  // ================= PAGINACIÓN =================
  filteredPaginados() {
    const start = (this.paginaActual-1) * this.itemsPorPagina;
    return this.filtered.slice(start, start+this.itemsPorPagina);
  }
  totalPaginas() { return Math.ceil(this.filtered.length / this.itemsPorPagina) || 1; }
  cambiarPagina(p: number) { if(p>=1 && p<=this.totalPaginas()) this.paginaActual = p; }

  // ================= GRAFICOS =================
  ngAfterViewInit() {  }

  generarGraficos() {
    const data = this.filtered;

    const conteo: any = {1:0,2:0,3:0,4:0,5:0};
    data.forEach(r => conteo[r.calificacion] = (conteo[r.calificacion]||0)+1);



    // PASTEL
    if(this.chartPastel) this.chartPastel.destroy();
    this.chartPastel = new Chart(this.chartPastelRef.nativeElement, {
      type:'pie',
      data:{
        labels:['1','2','3','4','5'],
        datasets:[{ data:[conteo[1],conteo[2],conteo[3],conteo[4],conteo[5]], backgroundColor:['#ef4444','#facc15','#f97316','#22c55e','#3b82f6'] }]
      },
      options:{ responsive:true }
    });

    // ===== PROMEDIO POR PROFESOR =====
if (this.chartProfesores) this.chartProfesores.destroy();

const labelsProfes = this.promediosPorProfesor.map(p => p.usuario);
const dataProfes = this.promediosPorProfesor.map(p => Number(p.promedio.toFixed(2)));

this.chartProfesores = new Chart(this.chartProfesoresRef.nativeElement, {
  type: 'bar',
  data: {
    labels: labelsProfes,
    datasets: [{
      label: 'Promedio',
      data: dataProfes,
      backgroundColor: '#6366f1'
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      y: {
        min: 0,
        max: 5
      }
    }
  }
});

  }


}
