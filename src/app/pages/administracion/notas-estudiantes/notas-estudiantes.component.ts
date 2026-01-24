// notas-estudiantes.component.ts
import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AsistentesService } from '../../../services/asistentes.service';
import { PdfGeneratorService } from '../../../services/pdf-generator.service';

@Component({
  selector: 'app-notas-estudiantes',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notas-estudiantes.component.html',
  styleUrl: './notas-estudiantes.component.scss',
})
export class NotasEstudiantesComponent {
  cedula = '';
  cargando = false;
  error = '';
  cursos: any[] = [];
  // 👇 Ahora resumenes tendrá varias tarjetas por "curso x sección"
  resumenes: any[] = [];
  cedulaActual: string = '';
  asistente: any;

  @ViewChild('reportRef') reportRef!: ElementRef;

  constructor(
    private api: AsistentesService,
    private pdfGenerator: PdfGeneratorService,
    private asistentesService: AsistentesService
  ) {}

  fecha() { return new Date(); }

  buscar() {
    this.error = '';
    if (!this.cedula.trim()) {
      this.error = 'Ingresa una cédula.';
      return;
    }

    this.cargando = true;
    const ced = this.cedula.trim();

    // ✅ Consumir V2 (agrupado por sección)
    this.api.obtenerNotasV2(ced).subscribe({
      next: (res: any) => {
        this.cedulaActual = ced;
        this.cursos = Array.isArray(res) ? res : [];

        // Cargar datos del asistente en paralelo
        this.obtenerDatosAsistente(ced);

        // 🔴 Aplanar: por cada curso, emitir un resumen por cada sección con items
        this.resumenes = this.cursos.flatMap((curso) => this.toResumenesPorSeccion(curso));
        console.log(this.resumenes, 'resumenes V2');
      },
      error: () => { this.error = 'No se pudo obtener la información.'; },
      complete: () => { this.cargando = false; },
    });
  }

  obtenerDatosAsistente(ced: string) {
    this.asistentesService.buscarPorCedula(ced).subscribe({
      next: (res: any) => { this.asistente = res; },
      error: () => { /* opcional manejar error */ }
    });
  }

  /**
   * Convierte un curso con { grades: { A:[], B:[], Otros:[] } }
   * en múltiples resumenes: uno por cada sección con items válidos.
   */
  toResumenesPorSeccion(curso: any): any[] {
    const gradesObj = curso?.grades && typeof curso.grades === 'object' ? curso.grades : {};
    const secciones = Object.keys(gradesObj);

    const res: any[] = [];
    for (const sec of secciones) {
      const items = Array.isArray(gradesObj[sec]) ? gradesObj[sec] : [];
      if (!items.length) continue;

      // Calcula métricas por sección
      const resumen = this.toResumenDesdeItems(curso, sec, items);
      res.push(resumen);
    }
    return res;
  }

  /**
   * Calcula totales con la misma lógica que tenías, pero por sección.
   * - "total" = item con itemName vacío (si existe)
   * - Si no hay "total", max = suma de max de items con nombre
   */
  toResumenDesdeItems(curso: any, seccion: string, items: any[]): any {
    const total = items.find((g: any) => !g.itemName || g.itemName.trim() === '');
    const itemsSinTotal = items.filter((g: any) => g.itemName && g.itemName.trim() !== '');

    const max =
      (total?.max ?? 0) ||
      itemsSinTotal.reduce((a: number, g: any) => a + (+g.max || 0), 0);

    const score = total?.graderaw ?? null;
    const percent =
      score != null && max > 0 ? +((100 * score) / max).toFixed(2) : null;

    const gradedCount = itemsSinTotal.filter(
      (g: any) => g.graderaw !== null && g.graderaw !== undefined
    ).length;
    const pendingCount = itemsSinTotal.length - gradedCount;

    return {
      id: `${curso.id}-${seccion}`, // id único por curso x sección
      courseId: curso.id,
      seccion,                      // 👈 importante para UI/PDF
      shortname: curso.shortname,
      fullname: curso.fullname,
      image: curso.image,
      score,
      max,
      percent,
      gradedCount,
      pendingCount,
      items: itemsSinTotal,
    };
  }

  trackById(i: number, r: any) {
    return r?.id ?? i; // ahora id contiene courseId-seccion
  }

  async descargarPdf() {
    await this.pdfGenerator.generarReporteMoodle(
      this.cursos,
      this.cedulaActual,
      this.asistente?.nombre ?? '-',
      this.asistente?.cursoNombre ?? '-'
    );
  }

// Devuelve ['A','B','Otros', ...] según lo que tenga el curso
getSecciones(curso: any): string[] {
  return curso?.grades && typeof curso.grades === 'object'
    ? Object.keys(curso.grades)
    : [];
}

// Ítems visibles en tabla (excluye el "total" cuyo itemName está vacío)
getSectionItems(curso: any, seccion: string) {
  const items = curso.grades?.[seccion] ?? [];

  const nombre = this.filtroNombre?.trim().toLowerCase() || '';
  const d1 = this.filtroDesde ? new Date(this.filtroDesde + 'T00:00:00') : null;
  const d2 = this.filtroHasta ? new Date(this.filtroHasta + 'T23:59:59') : null;

  return items.filter((it: any) => {
    if (nombre) {
      const n = (it?.itemName ?? '').toString().toLowerCase();
      if (!n.includes(nombre)) return false;
    }
    const dt = this.toDate(it?.gradedategraded);
    if (d1 && (!dt || dt < d1)) return false;
    if (d2 && (!dt || dt > d2)) return false;
    return true;
  });
}

// 👇 Pon esto en tu componente (reemplaza tu toDate actual)
private MESES_ES: Record<string, number> = {
  'ene': 0, 'enero': 0,
  'feb': 1, 'febrero': 1,
  'mar': 2, 'marzo': 2,
  'abr': 3, 'abril': 3,
  'may': 4, 'mayo': 4,
  'jun': 5, 'junio': 5,
  'jul': 6, 'julio': 6,
  'ago': 7, 'agosto': 7,
  'sep': 8, 'sept': 8, 'set': 8, 'septiembre': 8, 'setiembre': 8, // soporta "setiembre"
  'oct': 9, 'octubre': 9,
  'nov': 10, 'noviembre': 10,
  'dic': 11, 'diciembre': 11,
};

private stripDiacritics(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

private parseFechaEs(s: string): Date | null {
  if (!s) return null;
  let raw = this.stripDiacritics(String(s).trim().toLowerCase());

  // 1) "19 de septiembre de 2025, 16:30"  ó  "19 de septiembre de 2025 16:30"
  let m = raw.match(
    /^(\d{1,2})\s+de\s+([a-z\.]+)\s+de\s+(\d{4})(?:[\s,]+(\d{1,2}):(\d{2}))?$/
  );
  if (m) {
    const d = parseInt(m[1], 10);
    const mesTxt = m[2].replace(/\.$/, ''); // quita punto si viene "sept."
    const y = parseInt(m[3], 10);
    const hh = m[4] != null ? parseInt(m[4], 10) : 0;
    const mm = m[5] != null ? parseInt(m[5], 10) : 0;
    const mi = this.MESES_ES[mesTxt] ?? this.MESES_ES[mesTxt.slice(0, 3)];
    if (mi != null && !isNaN(d) && !isNaN(y) && !isNaN(hh) && !isNaN(mm)) {
      // Construye en hora local (tu navegador; idealmente America/Guayaquil)
      return new Date(y, mi, d, hh, mm, 0, 0);
    }
  }

  // 2) "17/09/2025 14:35"  ó  "17-09-2025 14:35"
  m = raw.match(
    /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/
  );
  if (m) {
    const d = parseInt(m[1], 10);
    const mi = parseInt(m[2], 10) - 1;
    const y = parseInt(m[3], 10);
    const hh = m[4] != null ? parseInt(m[4], 10) : 0;
    const mm = m[5] != null ? parseInt(m[5], 10) : 0;
    if (mi >= 0 && mi <= 11) return new Date(y, mi, d, hh, mm, 0, 0);
  }

  return null;
}

private toDate(v: any): Date | null {
  if (v == null || v === '—' || v === '') return null;

  // epoch seconds o ms
  if (typeof v === 'number') {
    // asume segundos si es chico
    return new Date(v * (v < 1e12 ? 1000 : 1));
  }
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;

  const s = String(v).trim();
  // intenta parseo ES
  const dES = this.parseFechaEs(s);
  if (dES) return dES;

  // último recurso: Date nativo (por si llega en ISO)
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}


getSectionStats(curso: any, seccion: string) {
  const items: any[] = Array.isArray(curso?.grades?.[seccion]) ? curso.grades[seccion] : [];

  // Ítem "total" explícito (nombre vacío)
  const total = items.find((g: any) => !g?.itemName || g.itemName.trim() === '');
  const visibles = items.filter((g: any) => g?.itemName && g.itemName.trim() !== '');

  // Bases
  const maxTotal = visibles.reduce((a: number, g: any) => a + (+g.max || 0), 0);
  const calificados = visibles.filter((g: any) => g.graderaw != null && g.max != null);
  const maxCalificado = calificados.reduce((a: number, g: any) => a + (+g.max || 0), 0);
  const score = calificados.reduce((a: number, g: any) => a + (+g.graderaw || 0), 0);

  // % sobre calificados (qué tan bien va en lo ya evaluado)
  const percentSobreCalificados = maxCalificado > 0 ? +((100 * score) / maxCalificado).toFixed(2) : null;
  // % sobre total (nota parcial penalizando pendientes)
  // Si hay total explícito, úsalo como base final (score/percent) por consistencia con Moodle
  const baseMaxTotal = total?.max ?? maxTotal;
  const baseScoreTotal = total?.graderaw ?? score;
  const percentSobreTotal = baseMaxTotal > 0 ? +((100 * baseScoreTotal) / baseMaxTotal).toFixed(2) : null;

  const gradedCount = calificados.length;
  const pendingCount = visibles.length - gradedCount;

  return {
    itemsCount: items.length,
    // Totales "de referencia"
    score,                // suma de calificados
    maxCalificado,        // base de calificados
    maxTotal: baseMaxTotal, // base total (o la del total explícito)
    // Porcentajes
    percentSobreCalificados,
    percentSobreTotal,
    hasExplicitTotal: !!total,
    gradedCount,
    pendingCount,
  };
}
// ============= Estado de filtros (component) =============
filtroNombre = '';
filtroDesde: string | null = null; // yyyy-MM-dd
filtroHasta: string | null = null; // yyyy-MM-dd



// ============= Deducción de “asignatura” =============
// 1) Si el item trae 'asignatura', úsalo.
// 2) Si no, usa las 2 primeras letras de idnumber:
//    - Si son iguales (AA, BB, …) => esa asignatura (A, B, …)
//    - Si no, "Otros"
getAsignaturaKey = (it: any): string => {
  const direct = it?.asignatura?.toString().trim();
  if (direct) return direct;

  const idn = (it?.idnumber ?? '').toString().trim();
  const m = idn.match(/^([A-Za-z])\1/); // AA, BB, CC…
  if (m) return m[1].toUpperCase();     // "A", "B", ...
  return 'Otros';
};

// ============= Lista de asignaturas de un curso =============
getAsignaturas(curso: any): string[] {
  const items: any[] = Array.isArray(curso?.grades)
    ? Object.values(curso.grades).flat()       // si ya viene por secciones
    : Array.isArray(curso?.items) ? curso.items : [];

  const set = new Set<string>();
  for (const it of items) set.add(this.getAsignaturaKey(it));
  return Array.from(set).sort((a, b) => (a === 'Otros' ? 1 : b === 'Otros' ? -1 : a.localeCompare(b)));
}

// ============= Filtro de items por curso + asignatura =============
getItemsFiltradosPorAsignatura(curso: any, asignatura: string): any[] {
  // Junta items sin perder compatibilidad
  const base: any[] = Array.isArray(curso?.grades)
    ? Object.values(curso.grades).flat()
    : Array.isArray(curso?.items) ? curso.items : [];

  const nombre = this.filtroNombre.trim().toLowerCase();
  const d1 = this.filtroDesde ? new Date(this.filtroDesde + 'T00:00:00') : null;
  const d2 = this.filtroHasta ? new Date(this.filtroHasta + 'T23:59:59') : null;

  return base
    .filter(it => this.getAsignaturaKey(it) === asignatura)
    .filter(it => {
      // nombre de actividad
      if (nombre) {
        const n = (it?.itemName ?? it?.name ?? '').toString().toLowerCase();
        if (!n.includes(nombre)) return false;
      }
      // fechas
      const dt = this.toDate(it?.gradedategraded);
      if (d1 && (!dt || dt < d1)) return false;
      if (d2 && (!dt || dt > d2)) return false;
      return true;
    });
}

// ============= Stats por asignatura (como en la UI) =============
getStatsAsignatura(curso: any, asignatura: string) {
  const items = this.getItemsFiltradosPorAsignatura(curso, asignatura);

  const total = items.find((g: any) => !g?.itemName || g.itemName.trim() === '');
  const visibles = items.filter((g: any) => g?.itemName && g.itemName.trim() !== '');

  const calificados = visibles.filter((g: any) => g.graderaw != null && g.max != null);
  const maxTotalCalc = visibles.reduce((a: number, g: any) => a + (+g.max || 0), 0);
  const maxCalificado = calificados.reduce((a: number, g: any) => a + (+g.max || 0), 0);
  const score = calificados.reduce((a: number, g: any) => a + (+g.graderaw || 0), 0);

  const baseMaxTotal = total?.max ?? maxTotalCalc;
  const baseScoreTotal = total?.graderaw ?? score;

  const percentSobreTotal =
    baseMaxTotal > 0 ? +((100 * baseScoreTotal) / baseMaxTotal).toFixed(2) : null;

  return {
    items, visibles, total,
    gradedCount: calificados.length,
    pendingCount: visibles.length - calificados.length,
    score, maxTotal: baseMaxTotal, percentSobreTotal
  };
}

formatComentario(val: any): string {
  if (val == null) return '—';
  const s = String(val).trim();
  if (!s) return '—';

  // ¿Parece HTML? (etiqueta de apertura/cierre simple)
  const looksHtml = /<\s*\/?\s*[a-zA-Z][\s\S]*>/.test(s);
  if (looksHtml) {
    return s; // Angular ya sanitiza [innerHTML] por defecto
  }

  // Texto plano: respeta saltos de línea
  const escaped = this.escapeHtml(s).replace(/\r?\n/g, '<br>');
  return `<p>${escaped}</p>`;
}
private escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
}
