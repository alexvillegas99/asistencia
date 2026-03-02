import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AsistentesService } from '../../../services/asistentes.service';
import { CursoService } from '../../../services/curso.service';
import { AuthService } from '../../../services/auth.service';
import { PdfGeneratorService } from '../../../services/pdf-generator.service';

/* ===== Enums & Tipos ===== */
export enum EtapaActual {
  SIN_CITA = 'SIN_CITA',
  PRIMERA = 'PRIMERA',
  SEGUNDA = 'SEGUNDA',
  TERCERA = 'TERCERA',
  CUARTA = 'CUARTA',
}
export enum EstadoCita {
  EN_PROCESO = 'EN_PROCESO',
  COMPLETA = 'COMPLETA',
  NO_ASISTE = 'NO_ASISTE',
  REAGENDAMIENTO = 'REAGENDAMIENTO',
}
export type EtapaKey = 'primera' | 'segunda' | 'tercera' | 'cuarta';

export interface CitaLog {
  estado: EstadoCita;
  fechaISO: string; // fecha definida para la cita (agendada / completada / etc.)
  comentario: string;
  tsISO: string; // timestamp del registro del comentario
}
export interface CitaEtapa {
  estado?: EstadoCita | null;
  fechaISO?: string | null;
  comentario?: string | null;
  logs: CitaLog[]; // historial por etapa
}
export interface Estudiante {
  id: string;
  cedula: string;
  nombre: string;
  paralelo: string;
  dealId: string;
  etapaActual: EtapaActual;
  etapas: Record<EtapaKey, CitaEtapa>;
  schedulerUrl?: string | null;
  /** NUEVO */
  siguienteCitaISO?: string | null;
  cursosIds?: string[] | null;
}

/* ===== Utilidades de orden de etapa ===== */
const rankEtapaActual: Record<EtapaActual, number> = {
  [EtapaActual.SIN_CITA]: 0,
  [EtapaActual.PRIMERA]: 1,
  [EtapaActual.SEGUNDA]: 2,
  [EtapaActual.TERCERA]: 3,
  [EtapaActual.CUARTA]: 4,
};
const etapaKeyToActual: Record<EtapaKey, EtapaActual> = {
  primera: EtapaActual.PRIMERA,
  segunda: EtapaActual.SEGUNDA,
  tercera: EtapaActual.TERCERA,
  cuarta: EtapaActual.CUARTA,
};

/* ===== Helpers de normalización (para evitar undefined) ===== */
function etapaDefault(): CitaEtapa {
  return { estado: null, fechaISO: null, comentario: null, logs: [] };
}
function normalizeEtapa(e: any): CitaEtapa {
  return {
    estado: (e?.estado as EstadoCita) ?? null,
    fechaISO: e?.fechaISO ?? null,
    comentario: e?.comentario ?? null,
    logs: Array.isArray(e?.logs) ? (e.logs as CitaLog[]) : [],
  };
}
function ovToEtapas(ov: any): Record<EtapaKey, CitaEtapa> {
  return {
    primera: ov?.primera ? normalizeEtapa(ov.primera) : etapaDefault(),
    segunda: ov?.segunda ? normalizeEtapa(ov.segunda) : etapaDefault(),
    tercera: ov?.tercera ? normalizeEtapa(ov.tercera) : etapaDefault(),
    cuarta: ov?.cuarta ? normalizeEtapa(ov.cuarta) : etapaDefault(),
  };
}

/* Tipo mínimo de lo que devuelve tu backend para un asistente */
interface AsistenteBackend {
  _id?: string;
  id?: string;
  cedula: string;
  nombre: string;
  negocio?: string; // dealId (Bitrix)
  curso?: string; // id del curso
  paralelo?: string; // si lo tienes
  schedulerUrl?: string;
  orientacionVocacional?: {
    etapaActual?: EtapaActual;
    primera?: CitaEtapa;
    segunda?: CitaEtapa;
    tercera?: CitaEtapa;
    cuarta?: CitaEtapa;
    siguienteCitaISO?: string | null;
  } | null;
}

@Component({
  selector: 'app-orientacion-vocacional',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './orientacion-vocacional.component.html',
})
export class OrientacionVocacionalComponent implements OnInit {
  constructor(
    private asistenteService: AsistentesService,
    private cursoService: CursoService,
    private authService: AuthService,
    private readonly asistentesService: AsistentesService,
    private readonly pdfGenerator: PdfGeneratorService,
  ) {}
  asistente: any;

  get canEditar(): boolean {
    const rol = this.authService?.user?.rol ?? '';
    return rol === 'ADMIN' || rol === 'PSICOLOGO';
  }

  ngOnInit(): void {
    this.getAsistentes();
    this.getCursos(); // 👈 carga cursos
    // Calcular mañana a las 00:00
    const hoy = new Date();
    hoy.setDate(hoy.getDate() + 1);
    hoy.setHours(0, 0, 0, 0);

    // Pasar a formato compatible con datetime-local: YYYY-MM-DDTHH:mm
    this.minSiguienteDia = hoy.toISOString().slice(0, 16);
  }

  // ===== NUEVO: cursos y filtro por curso =====
  cursos: Array<{ _id: string; nombre: string }> = [];
  filtroCurso: string = 'TODOS';
searchCurso = '';

getCursos() {
  this.cursoService.getCursos().subscribe({
    next: (cursos) => {
      this.cursos = (cursos ?? [])
        .map((c: any) => ({
          _id: c._id,
          nombre: (c.nombre ?? '').replace(/_/g, ' '),
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    },
    error: (err) => console.error('Error al obtener cursos:', err),
  });
}

  minSiguienteDia: string = '';

  /* Exponer enums al template */
  readonly EstadoCita = EstadoCita;
  readonly EtapaActual = EtapaActual;
  siguienteFechaSel: string = '';

  /* ===== Datos ===== */
  estudiantes: Estudiante[] = [];

  /* ===== Filtros / Búsqueda ===== */
  search = '';
  filtroParalelo = 'TODOS';
  filtroEtapa: EtapaActual | 'TODAS' = 'TODAS';

  get paralelos(): string[] {
    return Array.from(new Set(this.estudiantes.map((e) => e.paralelo))).sort();
  }

  /* ===== Carga desde servicio con normalización ===== */
  getAsistentes() {
    this.asistenteService.todosAsistentes().subscribe({
      next: (data: any[]) => {
        console.log(data);
        this.estudiantes = (data ?? []).map((a) => {
          const id = (a._id ?? a.id ?? crypto.randomUUID()).toString();
          const ov = a.orientacionVocacional ?? null;
          return {
            id,
            cedula: a.cedula,
            nombre: a.nombre,
            paralelo: a.paralelo ?? '-', // ajusta si obtienes el nombre real del paralelo
            dealId: a.negocio ?? '', // Bitrix dealId
            etapaActual: ov?.etapaActual ?? EtapaActual.SIN_CITA,
            etapas: ovToEtapas(ov),
            schedulerUrl: a.schedulerUrl ?? null,
            siguienteCitaISO: ov?.siguienteCitaISO ?? null,
            cursosIds: Array.isArray(a.cursos)
              ? a.cursos
              : a.curso
                ? [a.curso] // compatibilidad legacy
                : [],
          } as Estudiante;
        });
        // console.log('Asistentes normalizados:', this.estudiantes);
      },
      error: (error) => {
        console.error('Error al obtener asistentes:', error);
      },
    });
  }

  /* ===== Modal de gestión ===== */
  modalAbierto = false;
  estudianteSel: Estudiante | null = null;
  etapaSel: EtapaKey = 'primera';

  estadoSel: EstadoCita | '' = '';
  fechaSel: string = ''; // 'YYYY-MM-DDTHH:mm'
  comentarioSel: string = '';
  readOnly = false; // ⬅️ NUEVO
  abrirModal(est: Estudiante, soloLectura: boolean = false) {
    console.log(est);
    // ⬅️ firma extendida
    // asegurar estructura defensiva (aunque ya normalizamos)
    est.etapas = est.etapas ?? {
      primera: etapaDefault(),
      segunda: etapaDefault(),
      tercera: etapaDefault(),
      cuarta: etapaDefault(),
    };

    this.estudianteSel = est;

    // rol → si no puede editar, abrimos en sólo lectura (o si lo pides explícito)
    this.readOnly = soloLectura || !this.canEditar; // ⬅️ NUEVO
    this.mostrarHistorialGeneral = soloLectura; // ⬅️ NUEVO

    // por defecto sugerimos etapa actual (o primera si está en SIN_CITA)
    if (est.etapaActual === EtapaActual.SIN_CITA) {
      this.etapaSel = 'primera';
    } else {
      const actual = est.etapaActual;
      this.etapaSel =
        actual === EtapaActual.PRIMERA
          ? 'primera'
          : actual === EtapaActual.SEGUNDA
            ? 'segunda'
            : actual === EtapaActual.TERCERA
              ? 'tercera'
              : 'cuarta';
    }

    const datos = this.estudianteSel.etapas[this.etapaSel] || etapaDefault();
    this.estadoSel = (datos.estado as EstadoCita) ?? '';
    this.fechaSel = (datos.fechaISO ?? '').toString();
    this.siguienteFechaSel = (
      this.estudianteSel?.siguienteCitaISO ?? ''
    ).toString();
    this.comentarioSel = '';
    this.modalAbierto = true;
  }

  cerrarModal() {
    this.modalAbierto = false;
    this.estudianteSel = null;
    this.estadoSel = '';
    this.fechaSel = '';
    this.comentarioSel = '';
    // NUEVO
    this.siguienteFechaSel = '';
  }

  /* Evita retroceso de etapas: deshabilita etapas anteriores a la actual */
  etapaDeshabilitada(key: EtapaKey, est: Estudiante | null): boolean {
    if (!est) return true;

    const idxKey = keyIndex[key];
    const idxActual = stageIndex[est.etapaActual];
    const unlocked = maxUnlocked(est);

    // 1) No se puede retroceder (bloquea etapas anteriores a la actual)
    if (idxKey < idxActual) return true;

    // 2) No se puede saltar: solo hasta la etapa desbloqueada
    if (idxKey > unlocked) return true;

    return false;
  }

  /* Getters para usar en el template sin encadenar ?. con [key] */
  get etapaDatosSel(): CitaEtapa {
    return this.estudianteSel?.etapas?.[this.etapaSel] ?? etapaDefault();
  }
  get logsSel(): CitaLog[] {
    return this.estudianteSel?.etapas?.[this.etapaSel]?.logs ?? [];
  }

  /* Guardar exige comentario SIEMPRE y graba en historial */
  guardarCita() {
    if (!this.estudianteSel) return;

    // Validaciones mínimas
    if (!this.estadoSel) return;
    if (!this.fechaSel) return;
    if (!this.comentarioSel || !this.comentarioSel.trim()) return;

    const idx = this.estudiantes.findIndex(
      (e) => e.id === this.estudianteSel!.id,
    );
    if (idx < 0) return;

    // Normaliza fecha de la cita de la ETAPA (siempre requerida)
    const isoCita = this.fechaSel.includes('Z')
      ? this.fechaSel
      : new Date(this.fechaSel).toISOString();

    // Próxima cita: solo si estado != COMPLETA
    const isoSiguiente =
      this.estadoSel !== EstadoCita.COMPLETA && this.siguienteFechaSel
        ? this.siguienteFechaSel.includes('Z')
          ? this.siguienteFechaSel
          : new Date(this.siguienteFechaSel).toISOString()
        : null;

    const nowISO = new Date().toISOString();
    const key = this.etapaSel;
    const selectedActual = etapaKeyToActual[key];

    // Clonar y actualizar estudiante
    const actualizado: Estudiante = JSON.parse(
      JSON.stringify(this.estudiantes[idx]),
    );
    const stage = actualizado.etapas[key] || { logs: [] as CitaLog[] };

    // Registrar log (historial)
    stage.logs = stage.logs || [];
    stage.logs.push({
      estado: this.estadoSel as EstadoCita,
      fechaISO: isoCita,
      comentario: this.comentarioSel.trim(),
      tsISO: nowISO,
    });

    // Actualizar último estado visible de la etapa
    stage.estado = this.estadoSel as EstadoCita;
    stage.fechaISO = isoCita;
    stage.comentario = this.comentarioSel.trim();
    actualizado.etapas[key] = stage;
    // NUEVO: guardar próxima cita global en el estudiante (OV)
    (actualizado as Estudiante).siguienteCitaISO = isoSiguiente;

    // Mantén la etapa actual si el usuario edita la misma,
    // y evita retroceso. Si el usuario eligió una etapa mayor,
    // solo será posible si estaba desbloqueada por UI.
    const prevIdx = stageIndex[actualizado.etapaActual];
    const selIdx = stageIndex[selectedActual];
    if (selIdx >= prevIdx) {
      actualizado.etapaActual = selectedActual;
    }
    // Si el estado quedó COMPLETA, la siguiente etapa quedará desbloqueada
    // por la lógica de maxUnlocked cuando se vuelva a abrir el modal o refrescar la lista.

    // Persistir en array (UI optimista)
    this.estudiantes[idx] = actualizado;

    /* =========
     * PAYLOADS
     * ========= */

    // 1) PATCH parcial: solo la etapa modificada + etapaActual
    const payloadPatch = {
      estudianteId: actualizado.id, // o _id si tu backend lo espera así
      etapa: key, // 'primera' | 'segunda' | 'tercera' | 'cuarta'
      cambio: {
        estado: stage.estado, // 'EN_PROCESO' | 'COMPLETA' | 'NO_ASISTE' | 'REAGENDAMIENTO'
        fechaISO: stage.fechaISO, // ISO (UTC)
        comentario: stage.comentario,
        tsISO: nowISO, // cuándo se registró el cambio
      },
      etapaActual: actualizado.etapaActual, // 'PRIMERA' | 'SEGUNDA' | 'TERCERA' | 'CUARTA' | 'SIN_CITA'
    };

    // 2) PUT completo: toda la estructura de orientación vocacional (si prefieres enviar todo)
    const payloadPutCompleto = {
      estudianteId: actualizado.id,
      orientacionVocacional: {
        etapaActual: actualizado.etapaActual,
        etapas: actualizado.etapas, // { primera, segunda, tercera, cuarta } con logs
        siguienteCitaISO: (actualizado as Estudiante).siguienteCitaISO ?? null,
      },
    };

    // 3) Bitrix (negociación)
    const payloadBitrix = {
      dealId: actualizado.dealId, // tu id de negociación
      etapa: actualizado.etapaActual, // 'PRIMERA' | 'SEGUNDA' | 'TERCERA' | 'CUARTA' (o mapea si Bitrix usa otro naming)
      estado: stage.estado,
      fechaISO: stage.fechaISO,
      comentario: stage.comentario,
    };

    // ====== IMPRIMIR ======
    console.log(
      '>>> API PATCH (parcial):\n',
      JSON.stringify(payloadPatch, null, 2),
    );
    console.log(
      '>>> API PUT (completo):\n',
      JSON.stringify(payloadPutCompleto, null, 2),
    );
    console.log('>>> BITRIX:\n', JSON.stringify(payloadBitrix, null, 2));

    // 👉 Ejemplo de uso real:
    // this.vocacionalApi.patchEtapa(payloadPatch).subscribe(...)
    // this.vocacionalApi.putOV(payloadPutCompleto).subscribe(...)
    // this.bitrixService.sync(payloadBitrix).subscribe(...)
    this.asistenteService
      .actualizarOrientacionVocacional(actualizado.id, payloadPutCompleto)
      .subscribe({
        next: () => {
          console.log('Orientación vocacional actualizada correctamente');
        },
        error: (err) => {
          console.error('Error al actualizar orientación vocacional:', err);
        },
      });
    this.cerrarModal();
  }

  /* ===== UI helpers ===== */
  badgeClases(etapa: EtapaActual): string {
    const base =
      'inline-flex items-center px-2 py-1 rounded-full text-xs font-medium';
    switch (etapa) {
      case EtapaActual.SIN_CITA:
        return `${base} bg-slate-100 text-slate-700`;
      case EtapaActual.PRIMERA:
        return `${base} bg-blue-100 text-blue-700`;
      case EtapaActual.SEGUNDA:
        return `${base} bg-amber-100 text-amber-700`;
      case EtapaActual.TERCERA:
        return `${base} bg-violet-100 text-violet-700`;
      case EtapaActual.CUARTA:
        return `${base} bg-emerald-100 text-emerald-700`;
    }
  }
  etapaLabel(etapa: EtapaActual): string {
    switch (etapa) {
      case EtapaActual.SIN_CITA:
        return 'Sin cita asignada';
      case EtapaActual.PRIMERA:
        return 'Primera cita';
      case EtapaActual.SEGUNDA:
        return 'Segunda cita';
      case EtapaActual.TERCERA:
        return 'Tercera cita';
      case EtapaActual.CUARTA:
        return 'Cuarta cita';
    }
  }
  estadoLabel(e?: EstadoCita | null): string {
    if (!e) return '—';
    switch (e) {
      case EstadoCita.EN_PROCESO:
        return 'En proceso';
      case EstadoCita.COMPLETA:
        return 'Completa';
      case EstadoCita.NO_ASISTE:
        return 'No asiste';
      case EstadoCita.REAGENDAMIENTO:
        return 'Reagendamiento';
    }
  }
  formatFechaLocal(iso?: string | null): string {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      return new Intl.DateTimeFormat('es-EC', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(d);
    } catch {
      return iso ?? '—';
    }
  }

  // 1) Estado para mostrar/ocultar historial general
  mostrarHistorialGeneral = false;

  // 2) Toggle
  toggleHistorialGeneral() {
    this.mostrarHistorialGeneral = !this.mostrarHistorialGeneral;
  }

  // 3) Claves de etapas (si no la tienes ya)
  readonly etapaKeys: EtapaKey[] = ['primera', 'segunda', 'tercera', 'cuarta'];

  // 4) Historial general (agrega todos los logs y ordénalos DESC)
  get historialGeneral(): Array<{
    etapa: EtapaKey;
    etiqueta: string;
    log: CitaLog;
  }> {
    if (!this.estudianteSel) return [];
    const ETIQUETA_ETAPA: Record<EtapaKey, string> = {
      primera: 'Primera',
      segunda: 'Segunda',
      tercera: 'Tercera',
      cuarta: 'Cuarta',
    };
    const out: Array<{ etapa: EtapaKey; etiqueta: string; log: CitaLog }> = [];
    for (const k of this.etapaKeys) {
      const logs = this.estudianteSel.etapas?.[k]?.logs ?? [];
      for (const log of logs)
        out.push({ etapa: k, etiqueta: ETIQUETA_ETAPA[k], log });
    }
    out.sort(
      (a, b) =>
        new Date(b.log.tsISO || b.log.fechaISO).getTime() -
        new Date(a.log.tsISO || a.log.fechaISO).getTime(),
    );
    return out.reverse();
  }
  // Dentro de descargarFicha()
  async descargarFicha2() {
    if (!this.estudianteSel) return;
    const e = this.estudianteSel;

    // Espera los datos completos del asistente (cursoNombre, negocio, etc.)
    const asistente = await this.obtenerDatosAsistente(e.cedula);

    // Genera la ficha bonita en PDF
    await this.pdfGenerator.generarFichaOV(e, asistente);
  }

  // 5) Descargar/Imprimir ficha actual
  async descargarFicha() {
    if (!this.estudianteSel) return;
    const e = this.estudianteSel;

    const asistente = await this.obtenerDatosAsistente(e.cedula);

    const escape = (s: any) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const row = (k: EtapaKey, titulo: string) => {
      const st = e.etapas?.[k];
      const estado = this.estadoLabel(st?.estado ?? null) || '—';
      const fecha = this.formatFechaLocal(st?.fechaISO ?? null);
      const logs = (st?.logs ?? [])
        .map(
          (l) => `
        <tr>
          <td>${escape(this.estadoLabel(l.estado))}</td>
          <td>${escape(new Date(l.fechaISO).toLocaleString('es-EC'))}</td>
          <td>${escape(new Date(l.tsISO).toLocaleString('es-EC'))}</td>
          <td>${escape(l.comentario)}</td>
        </tr>`,
        )
        .join('');

      return `
      <h3>${titulo} cita</h3>
      <p><b>Estado:</b> ${escape(estado)} &nbsp; <b>Fecha:</b> ${escape(
        fecha,
      )}</p>

      <table border="1" cellspacing="0" cellpadding="6" width="100%">
        <thead><tr><th>Estado</th><th>Fecha cita</th><th>Registrado</th><th>Comentario</th></tr></thead>
        <tbody>${logs || '<tr><td colspan="4">Sin registros</td></tr>'}</tbody>
      </table>
      <hr/>`;
    };

    const html = `<!doctype html><html lang="es"><head>
<meta charset="utf-8"><title>Ficha ${escape(e.nombre)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;margin:24px;color:#0f172a}
  h1{margin:0 0 4px 0;font-size:20px}
  h3{margin:12px 0 6px 0}
  hr{margin:16px 0;border:none;border-top:1px solid #e2e8f0}
</style>
</head><body>
  <h1>Ficha de orientación vocacional</h1>
  <p><b>Nombre:</b> ${escape(e.nombre)} &nbsp; <b>Cédula:</b> ${escape(
    e.cedula,
  )}</p>
  <p><b>Curso:</b> ${escape(asistente?.cursoNombre || '—')} &nbsp; <b>Deal:</b> ${escape(
    asistente?.negocio || '—',
  )}</p>
  <p><b>Etapa actual:</b> ${escape(
    this.etapaLabel(e.etapaActual),
  )} &nbsp; <b>Emitido:</b> ${escape(new Date().toLocaleString('es-EC'))}</p>
  <hr/>
  ${row('primera', 'Primera')}
  ${row('segunda', 'Segunda')}
  ${row('tercera', 'Tercera')}
  ${row('cuarta', 'Cuarta')}
  <script>setTimeout(()=>window.print(),300)</script>
</body></html>`;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  }

  get listadoFiltrado(): Estudiante[] {
    console.log(this.filtroCurso);

    return (
      this.estudiantes
        // filtro por CURSO (NUEVO)
       .filter((e) =>
  this.filtroCurso === 'TODOS'
    ? true
    : e.cursosIds?.includes(this.filtroCurso)
)
        // ya existentes
        .filter((e) =>
          this.filtroParalelo === 'TODOS'
            ? true
            : e.paralelo === this.filtroParalelo,
        )
        .filter((e) =>
          this.filtroEtapa === 'TODAS'
            ? true
            : e.etapaActual === this.filtroEtapa,
        )
        .filter((e) => {
          const q = this.search.trim().toLowerCase();
          if (!q) return true;
          return (
            e.nombre.toLowerCase().includes(q) ||
            e.cedula.toLowerCase().includes(q)
          );
        })
    );
  }

  // Paginación (solo front)
  currentPage = 1;
  itemsPerPage = 10; // puedes cambiar a 5, 20, etc.
  get totalPages(): number {
    return Math.ceil(this.listadoFiltrado.length / this.itemsPerPage);
  }

  // Devuelve solo la parte de la página actual
  get listadoPaginado() {
    const start = (this.currentPage - 1) * this.itemsPerPage;
    return this.listadoFiltrado.slice(start, start + this.itemsPerPage);
  }

  // Cambiar de página
  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }
  get pagesToShow(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 2; // cuántas páginas mostrar antes y después

    const range: number[] = [];
    const rangeWithDots: number[] = [];
    let l: number | undefined;

    for (let i = 1; i <= total; i++) {
      if (
        i === 1 ||
        i === total ||
        (i >= current - delta && i <= current + delta)
      ) {
        range.push(i);
      }
    }

    for (const i of range) {
      if (l) {
        if (i - l === 2) {
          rangeWithDots.push(l + 1);
        } else if (i - l > 2) {
          rangeWithDots.push(-1); // -1 representará "..."
        }
      }
      rangeWithDots.push(i);
      l = i;
    }

    return rangeWithDots;
  }

  async obtenerDatosAsistente(cedula: string): Promise<any> {
    return new Promise((resolve, reject) => {
      this.asistentesService.buscarPorCedula(cedula).subscribe({
        next: (res: any) => {
          this.asistente = res;
          console.log(res, 'asistente');
          resolve(res);
        },
        error: (err) => reject(err),
      });
    });
  }

  // (opcional) si quieres limpiarlo en caliente cuando cambie el select
  // llama a esto con (change) en el <select> de estado o usa un setter
  onEstadoChange() {
    if (this.estadoSel === EstadoCita.COMPLETA) {
      this.siguienteFechaSel = '';
    }
  }

  dropdownCursoAbierto = false;


toggleCursoDropdown() {
  this.dropdownCursoAbierto = !this.dropdownCursoAbierto;
}

selectCurso(id: string) {
  this.filtroCurso = id;
  this.dropdownCursoAbierto = false;
  this.currentPage = 1;
}

get cursosFiltrados() {
  const q = this.searchCurso.trim().toLowerCase();
  if (!q) return this.cursos;
  return this.cursos.filter(c =>
    c.nombre.toLowerCase().includes(q)
  );
}

get nombreCursoSeleccionado(): string {
  if (this.filtroCurso === 'TODOS') return 'Todos los cursos';
  return this.cursos.find(c => c._id === this.filtroCurso)?.nombre ?? 'Seleccionar';
}
}
// Índices para comparar etapas
const stageIndex: Record<EtapaActual, number> = {
  [EtapaActual.SIN_CITA]: 0,
  [EtapaActual.PRIMERA]: 1,
  [EtapaActual.SEGUNDA]: 2,
  [EtapaActual.TERCERA]: 3,
  [EtapaActual.CUARTA]: 4,
};
const keyIndex: Record<EtapaKey, number> = {
  primera: 1,
  segunda: 2,
  tercera: 3,
  cuarta: 4,
};

// ¿Hasta qué etapa está desbloqueado según COMPLETA consecutivas?
function maxUnlocked(est: Estudiante): number {
  let max = 1; // siempre al menos la 1ª
  const p = est.etapas?.primera?.estado === EstadoCita.COMPLETA;
  const s = est.etapas?.segunda?.estado === EstadoCita.COMPLETA;
  const t = est.etapas?.tercera?.estado === EstadoCita.COMPLETA;

  if (p) max = 2;
  if (p && s) max = 3;
  if (p && s && t) max = 4;
  return max;
}
