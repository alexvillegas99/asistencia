import { Component, OnInit } from '@angular/core';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { AsistenciasService } from '../../../services/asistencias.service';
import { CursoService } from '../../../services/curso.service';

import { Subject, forkJoin, of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged } from 'rxjs/operators';

/* =========================
   TIPOS
========================= */

type AsistenciaRegistro = {
  fecha: string;
  asistentes: Array<{
    cedula: string;
    nombre: string;
    cursoId?: string;
    marcas?: string[];
  }>;
};

type Alumno = {
  cedula: string;
  nombre: string;
  fechaInscripcion?: string;
  cursoId?: string;
};

@Component({
  selector: 'app-reporte-asistencias',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reportes.component.html',
})
export class ReportesComponent implements OnInit {
  /* =========================
     ESTADO BASE
  ========================= */

  cursos: any[] = [];
  selectedCursoId = '';
  selectedCurso: any | null = null;

  asistencias: AsistenciaRegistro[] = [];
  loading = false;
  downloading = false;

  /**
   * fecha -> "cedula|cursoId" -> { marcas[] }
   */
  mapAsistencia: Record<
    string,
    Record<string, { marcas: string[] }>
  > = {};

  estudiantes: Alumno[] = [];
  fechas: string[] = [];

  /**
   * fecha -> cantidad máxima de marcas (columnas dinámicas)
   */
  maxMarcasPorFecha: Record<string, number> = {};

  inscripcionPorCedula: Record<string, string> = {};
  cursoNombrePorKey: Record<string, string> = {};

  /* =========================
     FILTROS
  ========================= */

  searchTerm = '';
  filtroFechaInicio = '';
  filtroFechaFin = '';
  selectedAlumnoCedula = '';
  soloConRegistros = false;
  desdeInscripcion = false;

  /* =========================
     PAGINACIÓN
  ========================= */

  pageSizes = [10, 20, 50, 100];
  limit = 20;
  page = 1;
  total = 0;
  totalPages = 1;
  pages: number[] = [];

  fechasFiltradas: string[] = [];
  visibleEstudiantes: Alumno[] = [];

  private search$ = new Subject<string>();

  /* =========================
     ORDEN
  ========================= */

  sortMode: 'nombres' | 'apellidos' = 'nombres';
onSortModeChange() {
  this.applyFiltersAndPaginate(false);
}

  constructor(
    private readonly asistenciaService: AsistenciasService,
    private readonly cursoService: CursoService
  ) {}

  ngOnInit(): void {
    this.loadCursos();
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((term) => this.onSearchDebounced(term));
  }

  /* =========================
     HELPERS BASE
  ========================= */

  private makeKey(cedula: string, cursoId: string) {
    return `${cedula}|${cursoId}`;
  }

  private getCursoIdFrom(est: { cursoId?: string; curso?: string }): string {
    return est.cursoId || est.curso || '';
  }

  get globalMode(): boolean {
    return !this.selectedCursoId && this.searchTerm.trim().length >= 3;
  }

  getCursoDe(est: { cedula: string; cursoId?: string; curso?: string }): string {
    if (!this.globalMode) return this.selectedCurso?.nombre || '—';
    const cursoId = this.getCursoIdFrom(est);
    const key = this.makeKey(est.cedula, cursoId);
    return this.cursoNombrePorKey[key] || '—';
  }

  /* =========================
     CARGAS
  ========================= */

loadCursos() {
  this.cursoService.getCursos().subscribe({
    next: (c) => {
      this.cursos = (c || []).map((curso: any) => ({
        ...curso,
        nombre: (curso.nombre || '').replace(/_/g, ' ')
      }));
    },
    error: () => (this.cursos = []),
  });
}


  onCursoChange() {
    if (!this.selectedCursoId) {
      this.resetIndices();
      if (this.globalMode) this.buscarGlobal();
      return;
    }

    this.selectedCurso =
      this.cursos.find((c) => c._id === this.selectedCursoId) || null;

    this.loading = true;
    this.asistenciaService.getAsistenciasV2(this.selectedCursoId).subscribe({
      next: (data) => {
        const normalized = this.normalizeAsistencias(data || []);

        this.asistencias = normalized.map((reg) => ({
          ...reg,
          asistentes: (reg.asistentes || []).filter(
            (a) => a.cursoId === this.selectedCursoId
          ),
        }));

        this.asistencias = this.asistencias.filter(
          (r) => (r.asistentes || []).length > 0
        );

        this.buildIndex();
        this.applyFiltersAndPaginate(true);
      },
      error: () => this.resetIndices(),
      complete: () => (this.loading = false),
    });
  }

  private normalizeAsistencias(data: any[]): AsistenciaRegistro[] {
    return (data || []).map((reg) => ({
      fecha: reg.fecha,
      asistentes: (reg.asistentes || []).map((a: any) => ({
        cedula: a.cedula,
        nombre: a.nombre || '',
        cursoId: a.cursoId || a.curso || '',
        marcas: (a.marcas || []).slice().sort(),
      })),
    }));
  }

  /* =========================
     INDEX (CLAVE)
  ========================= */

  buildIndex() {
    this.mapAsistencia = {};
    this.maxMarcasPorFecha = {};

    const alumnos = new Map<string, Alumno>();
    const fechasSet = new Set<string>();

    for (const reg of this.asistencias) {
      const fecha = reg.fecha;
      if (!fecha) continue;

      fechasSet.add(fecha);
      if (!this.mapAsistencia[fecha]) this.mapAsistencia[fecha] = {};

      for (const a of reg.asistentes || []) {
        const cursoId = a.cursoId || '';
        if (!cursoId) continue;

        const key = this.makeKey(a.cedula, cursoId);
        const marcas = (a.marcas || []).slice().sort();

        this.mapAsistencia[fecha][key] = { marcas };

        if (!alumnos.has(key)) {
          alumnos.set(key, {
            cedula: a.cedula,
            nombre: a.nombre || '',
            cursoId,
          });
        }
      }
    }

    this.estudiantes = Array.from(alumnos.values());
    this.fechas = Array.from(fechasSet).sort();

    // 🔑 columnas dinámicas por fecha
    for (const fecha of this.fechas) {
      let max = 0;
      for (const e of this.estudiantes) {
        const key = this.makeKey(e.cedula, e.cursoId || '');
        const count = this.mapAsistencia[fecha]?.[key]?.marcas.length || 0;
        if (count > max) max = count;
      }
      this.maxMarcasPorFecha[fecha] = max;
    }
  }

  resetIndices() {
    this.mapAsistencia = {};
    this.estudiantes = [];
    this.fechas = [];
    this.maxMarcasPorFecha = {};
    this.inscripcionPorCedula = {};
    this.cursoNombrePorKey = {};
    this.applyFiltersAndPaginate(true);
  }

  /* =========================
     HELPERS MARCAS (HTML)
  ========================= */

  getMarcasIndices(fecha: string): number[] {
    return Array.from(
      { length: this.maxMarcasPorFecha[fecha] || 0 },
      (_, i) => i
    );
  }

  getMarca(
    cedula: string,
    cursoId: string,
    fecha: string,
    index: number
  ): string {
    const key = this.makeKey(cedula, cursoId);
    return this.mapAsistencia[fecha]?.[key]?.marcas[index] || '';
  }

  hasMarca(
    cedula: string,
    cursoId: string,
    fecha: string,
    index: number
  ): boolean {
    const key = this.makeKey(cedula, cursoId);
    return !!this.mapAsistencia[fecha]?.[key]?.marcas[index];
  }

  /* =========================
     FILTROS + PAGINACIÓN
  ========================= */

  onSearchChange(term: string) {
    this.search$.next(term ?? '');
  }

  private onSearchDebounced(_: string) {
    if (this.globalMode) this.buscarGlobal();
    else this.applyFiltersAndPaginate(true);
  }

  resetearFiltros() {
    this.searchTerm = '';
    this.filtroFechaInicio = '';
    this.filtroFechaFin = '';
    this.selectedAlumnoCedula = '';
    this.soloConRegistros = false;
    this.desdeInscripcion = false;

    if (!this.selectedCursoId && !this.globalMode) {
      this.resetIndices();
      return;
    }
    this.applyFiltersAndPaginate(true);
  }

  private filtrarEstudiantes(): Alumno[] {
    let arr = [...this.estudiantes];

    if (this.selectedAlumnoCedula) {
      arr = arr.filter((e) => e.cedula === this.selectedAlumnoCedula);
    }

    if (this.searchTerm) {
      const q = this.searchTerm.toLowerCase().trim();
      arr = arr.filter(
        (e) =>
          e.cedula.includes(q) ||
          (e.nombre || '').toLowerCase().includes(q)
      );
    }

    if (this.sortMode === 'apellidos') {
      arr.sort((a, b) => {
        const ak = this.surnameKeyForSort(a.nombre || '');
        const bk = this.surnameKeyForSort(b.nombre || '');
        if (ak.k1 !== bk.k1) return ak.k1.localeCompare(bk.k1);
        if (ak.k2 !== bk.k2) return ak.k2.localeCompare(bk.k2);
        if (ak.k3 !== bk.k3) return ak.k3.localeCompare(bk.k3);
        return (a.cedula || '').localeCompare(b.cedula || '');
      });
    } else {
      arr.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
    }

    return arr;
  }

  private filtrarFechas(estudiantesCandidatos: Alumno[]): string[] {
    let fechas = this.fechas.filter(
      (f) =>
        (!this.filtroFechaInicio || f >= this.filtroFechaInicio) &&
        (!this.filtroFechaFin || f <= this.filtroFechaFin)
    );

    if (this.soloConRegistros) {
      fechas = fechas.filter((f) =>
        estudiantesCandidatos.some((e) => {
          const key = this.makeKey(e.cedula, e.cursoId || '');
          return (this.mapAsistencia[f]?.[key]?.marcas.length || 0) > 0;
        })
      );
    }

    return fechas;
  }

  applyFiltersAndPaginate(resetPage = false) {
    const candidatos = this.filtrarEstudiantes();
    this.fechasFiltradas = this.filtrarFechas(candidatos);

    this.total = candidatos.length;
    this.totalPages = Math.max(1, Math.ceil(this.total / this.limit));
    if (resetPage) this.page = 1;
    if (this.page > this.totalPages) this.page = this.totalPages;

    const start = (this.page - 1) * this.limit;
    const end = start + this.limit;
    this.visibleEstudiantes = candidatos.slice(start, end);

    this.pages = this.computePages(this.page, this.totalPages);
  }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.page = p;
    this.applyFiltersAndPaginate(false);
  }

  private computePages(page: number, total: number): number[] {
    const arr: number[] = [];
    const span = 5;
    let from = Math.max(1, page - Math.floor(span / 2));
    let to = Math.min(total, from + span - 1);
    from = Math.max(1, to - span + 1);
    for (let i = from; i <= to; i++) arr.push(i);
    return arr;
  }

  /* =========================
     EXPORTS (SIN CAMBIOS)
  ========================= */

async exportarXls() {
  if (!this.fechasFiltradas.length) return;
  this.downloading = true;

  try {
    const fechaDescarga = new Date().toISOString().split('T')[0];

    const curso = this.cursos.find((c) => c._id === this.selectedCursoId);
    const nombreCurso = curso
      ? curso.nombre
      : this.globalMode
      ? 'Global'
      : 'Curso';

    const estudiantesExport = this.filtrarEstudiantes();

    /* =========================
       HEADERS
       ========================= */

    const headerRow1: any[] = this.globalMode
      ? ['Curso', 'Cédula', 'Nombre']
      : ['Cédula', 'Nombre'];

    const headerRow2: any[] = this.globalMode
      ? ['', '', '']
      : ['', ''];

    for (const fecha of this.fechasFiltradas) {
      const max = this.maxMarcasPorFecha[fecha] || 1;

      // fila 1: fecha con colspan lógico
      for (let i = 0; i < max; i++) {
        headerRow1.push(fecha);
      }

      // fila 2: Marca 1..N
      for (let i = 0; i < max; i++) {
        headerRow2.push(`Marca ${i + 1}`);
      }
    }

    /* =========================
       DATA
       ========================= */

    const data = estudiantesExport.map((est) => {
      const row: any[] = this.globalMode
        ? [this.getCursoDe(est), est.cedula, this.getNombreVisible(est.nombre)]
        : [est.cedula, this.getNombreVisible(est.nombre)];

      const cursoId = est.cursoId || this.selectedCursoId || '';

      for (const fecha of this.fechasFiltradas) {
        const marcas = this.getMarcas(est.cedula, cursoId, fecha);
        const max = this.maxMarcasPorFecha[fecha] || 1;

        for (let i = 0; i < max; i++) {
          row.push(marcas[i] || '');
        }
      }

      return row;
    });

    /* =========================
       SHEET
       ========================= */

    const ws = XLSX.utils.aoa_to_sheet([
      headerRow1,
      headerRow2,
      ...data,
    ]);

    /* =========================
       COL WIDTHS
       ========================= */

    const fixedCols = this.globalMode ? 3 : 2;
    const cols: any[] = [];

    for (let i = 0; i < fixedCols; i++) {
      cols.push({ wpx: i === 2 ? 220 : 140 });
    }

    for (const fecha of this.fechasFiltradas) {
      const max = this.maxMarcasPorFecha[fecha] || 1;
      for (let i = 0; i < max; i++) {
        cols.push({ wpx: 110 });
      }
    }

    ws['!cols'] = cols;

    /* =========================
       MERGES (fechas)
       ========================= */

    let colIndex = fixedCols;
    ws['!merges'] = [];

    for (const fecha of this.fechasFiltradas) {
      const max = this.maxMarcasPorFecha[fecha] || 1;

      if (max > 1) {
        ws['!merges'].push({
          s: { r: 0, c: colIndex },
          e: { r: 0, c: colIndex + max - 1 },
        });
      }

      colIndex += max;
    }

    /* =========================
       EXPORT
       ========================= */

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Asistencias');

    const buf = XLSX.write(wb, {
      bookType: 'xlsx',
      type: 'array',
    });

    saveAs(
      new Blob([buf], {
        type:
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      `Asistencias-${nombreCurso}-${fechaDescarga}.xlsx`
    );
  } finally {
    this.downloading = false;
  }
}
getMarcas(
  cedula: string,
  cursoId: string,
  fecha: string
): string[] {
  const key = this.makeKey(cedula, cursoId);
  const marcas = this.mapAsistencia[fecha]?.[key]?.marcas;
  return Array.isArray(marcas) ? marcas : [];
}
async exportarPdf() {
  if (!this.fechasFiltradas.length) return;
  this.downloading = true;

  try {
    const fechaDescarga = new Date().toISOString().split('T')[0];

    const curso = this.cursos.find(c => c._id === this.selectedCursoId);
    const nombreCurso = curso
      ? curso.nombre
      : this.globalMode
      ? 'Global'
      : 'Curso';

    const estudiantesExport = this.filtrarEstudiantes();

    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'pt',
      format: 'a4',
    });

    /* ================= TITULO PRINCIPAL ================= */

    doc.setFontSize(12);
    doc.text('Reporte de Asistencias', 20, 30);

    doc.setFontSize(10);
    doc.text(`Curso: ${nombreCurso}`, 20, 46);

    let currentY = 70;

    /* ================= UNA TABLA POR FECHA (SIN addPage) ================= */

    for (const fecha of this.fechasFiltradas) {
      const max = this.maxMarcasPorFecha[fecha] || 1;

      /* -------- subtitulo por fecha -------- */

      doc.setFontSize(10);
      doc.text(`Fecha: ${fecha}`, 20, currentY);
      currentY += 10;

      /* ================= HEADERS ================= */

      const headerRow1: string[] = this.globalMode
        ? ['Curso', 'Cédula', 'Nombre']
        : ['Cédula', 'Nombre'];

      const headerRow2: string[] = this.globalMode
        ? ['', '', '']
        : ['', ''];

      for (let i = 0; i < max; i++) {
        headerRow1.push(fecha);
        headerRow2.push(`Marca ${i + 1}`);
      }

      /* ================= BODY ================= */

      const body = estudiantesExport.map(est => {
        const row = this.globalMode
          ? [this.getCursoDe(est), est.cedula, this.getNombreVisible(est.nombre)]
          : [est.cedula, this.getNombreVisible(est.nombre)];

        const cursoId = est.cursoId || this.selectedCursoId || '';
        const marcas = this.getMarcas(est.cedula, cursoId, fecha);

        for (let i = 0; i < max; i++) {
          row.push(marcas[i] || '');
        }

        return row;
      });

      /* ================= TABLE ================= */

      (doc as any).autoTable({
        head: [headerRow1, headerRow2],
        body,
        startY: currentY,
        theme: 'grid',
        styles: {
          fontSize: 8,
          cellPadding: 3,
          halign: 'center',
          valign: 'middle',
        },
        headStyles: {
          fillColor: [240, 240, 240],
          textColor: 20,
          fontStyle: 'bold',
        },
        margin: { left: 20, right: 20 },
      });

      // 🔴 posicionar siguiente bloque debajo
      currentY = (doc as any).lastAutoTable.finalY + 25;
    }

    doc.save(`Asistencias-${nombreCurso}-${fechaDescarga}.pdf`);
  } finally {
    this.downloading = false;
  }
}






  /* =========================
     BÚSQUEDA GLOBAL
  ========================= */

  private buscarGlobal() {
    this.loading = true;
    const cursos = this.cursos || [];

    const peticiones = cursos.map((c) =>
      this.asistenciaService.getAsistenciasV2(c._id).pipe(
        catchError(() => of([] as AsistenciaRegistro[]))
      )
    );

    forkJoin(peticiones).subscribe({
      next: (listas) => {
        const term = this.searchTerm.toLowerCase().trim();
        const combined: AsistenciaRegistro[] = [];

        this.cursoNombrePorKey = {};

        listas.forEach((regs, idx) => {
          const curso = cursos[idx];
          const cursoId = curso?._id || '';
          const nombreCurso = curso?.nombre || '';

          (regs as AsistenciaRegistro[]).forEach((reg) => {
            const asistentesFiltrados = (reg.asistentes || [])
              .filter((a: any) => {
                const matchPersona =
                  (a.cedula || '').includes(term) ||
                  (a.nombre || '').toLowerCase().includes(term);
                const realCursoId = String(a.cursoId ?? a.curso ?? '').trim();
                return matchPersona && realCursoId === cursoId;
              })
              .map((a: any) => ({
                cedula: a.cedula,
                nombre: a.nombre || '',
                cursoId: a.cursoId,
                marcas: (a.marcas || []).slice().sort(),
              }));

            if (asistentesFiltrados.length) {
              for (const a of asistentesFiltrados) {
                const key = this.makeKey(a.cedula, a.cursoId);
                this.cursoNombrePorKey[key] = nombreCurso;
              }
              combined.push({ fecha: reg.fecha, asistentes: asistentesFiltrados });
            }
          });
        });

        this.selectedCurso = null;
        this.selectedCursoId = '';
        this.asistencias = combined;

        this.buildIndex();
        this.applyFiltersAndPaginate(true);
      },
      error: () => this.resetIndices(),
      complete: () => (this.loading = false),
    });
  }

  /* =========================
     ORDEN APELLIDOS
  ========================= */

  private norm(s: string): string {
    return (s ?? '')
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
  }

  private readonly _oneParticles = new Set([
    'de', 'del', 'la', 'las', 'los', 'van', 'von', 'da', 'di', 'do', 'dos', 'du', 'bin', 'al'
  ]);

  private readonly _twoParticles = new Set(['de la', 'de las', 'de los']);

  private buildSurnameBlock(tokens: string[], end: number) {
    let start = end;
    if (start - 1 >= 0 && this._oneParticles.has(tokens[start - 1])) {
      if (
        start - 2 >= 0 &&
        this._twoParticles.has(`${tokens[start - 2]} ${tokens[start - 1]}`)
      ) {
        start -= 2;
      } else {
        start -= 1;
      }
    }
    return { start, end };
  }

  private splitName(fullName: string) {
    const tokens = this.norm(fullName).split(' ');
    const n = tokens.length;
    if (n < 2) return { first: '', s1: tokens[0] || '', s2: '' };

    const s2b = this.buildSurnameBlock(tokens, n - 1);
    const s1b = this.buildSurnameBlock(tokens, s2b.start - 1);

    return {
      first: tokens.slice(0, s1b.start).join(' '),
      s1: tokens.slice(s1b.start, s1b.end + 1).join(' '),
      s2: tokens.slice(s2b.start, s2b.end + 1).join(' '),
    };
  }

  private surnameKeyForSort(fullName: string): { k1: string; k2: string; k3: string } {
    const { first, s1, s2 } = this.splitName(fullName);
    return { k1: this.norm(s1), k2: this.norm(s2), k3: this.norm(first) };
  }

  getNombreVisible(fullName: string): string {
    const { first, s1, s2 } = this.splitName(fullName);
    if (this.sortMode === 'apellidos') {
      return [s1, s2, first].filter(Boolean).join(' ') || '';
    }
    return fullName;
  }

  setSortMode(mode: 'nombres' | 'apellidos') {
    if (this.sortMode !== mode) {
      this.sortMode = mode;
      this.applyFiltersAndPaginate(false);
    }
  }


}
