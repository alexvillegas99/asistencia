import { Component, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as XLSX from 'xlsx';
import { RatingsService } from '../ratings.service';

@Component({
  selector: 'app-ratings-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ratings-dashboard.component.html',
})
export class RatingsDashboardComponent implements OnInit {
  ratings: any[] = [];
  filtered: any[] = [];

  total = 0;
  promedio = 0;
  altas = 0;

  from = '';
  to = '';

  correosDisponibles: string[] = [];
  correosSeleccionados: string[] = [];

  // 🔴 DEBE SER BOOLEAN Y ARRANCAR EN FALSE
  correoDropdownAbierto = false;

  constructor(private readonly service: RatingsService) {}

  ngOnInit(): void {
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
    this.correosDisponibles = Array.from(
      new Set(
        data
          .map(r => r.usuario)
          .filter(Boolean),
      ),
    ).sort();
  }

  aplicarFiltros() {
    this.filtered = this.correosSeleccionados.length
      ? this.ratings.filter(r =>
          this.correosSeleccionados.includes(r.usuario),
        )
      : [...this.ratings];

    this.calcularMetricas(this.filtered);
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

    XLSX.writeFile(
      wb,
      `calificaciones_${this.from || 'all'}_${this.to || 'all'}.xlsx`,
    );
  }

  private calcularMetricas(data: any[]) {
    this.total = data.length;

    if (!data.length) {
      this.promedio = 0;
      this.altas = 0;
      return;
    }

    const suma = data.reduce(
      (acc, r) => acc + Number(r.calificacion || 0),
      0,
    );

    this.promedio = suma / data.length;
    this.altas = data.filter(r => r.calificacion >= 4).length;
  }

  // ================= MULTISELECT =================

  toggleCorreoDropdown() {
    this.correoDropdownAbierto = !this.correoDropdownAbierto;
  }

  toggleCorreo(correo: string) {
    if (this.correosSeleccionados.includes(correo)) {
      this.correosSeleccionados =
        this.correosSeleccionados.filter(c => c !== correo);
    } else {
      this.correosSeleccionados = [
        ...this.correosSeleccionados,
        correo,
      ];
    }

    this.aplicarFiltros();
  }

  quitarCorreo(correo: string) {
    this.correosSeleccionados =
      this.correosSeleccionados.filter(c => c !== correo);

    this.aplicarFiltros();
  }

  // 🔴 CIERRA SOLO SI SE CLICKEA FUERA
  @HostListener('document:click', ['$event'])
  closeDropdown(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.correo-select')) {
      this.correoDropdownAbierto = false;
    }
  }
}
