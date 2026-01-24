import { Inject, Injectable, PLATFORM_ID } from '@angular/core';
import * as pdfMake from 'pdfmake/build/pdfmake';
import * as pdfFonts from 'pdfmake/build/vfs_fonts';
import * as XLSX from 'xlsx';
import {
  Content,
  StyleDictionary,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';

import { isPlatformBrowser } from '@angular/common';

@Injectable({ providedIn: 'root' })
export class PdfGeneratorService {
  private pdfMake!: any; // guardamos aquí la instancia ya configurada

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    this.ensurePdfMake(); // importante: cargar pdfMake + vfs + fonts
  }

  private async ensurePdfMake() {
    if (this.pdfMake || !isPlatformBrowser(this.platformId)) return;

    const pm = await import('pdfmake/build/pdfmake');
    const pf = await import('pdfmake/build/vfs_fonts');

    // tomar default si existe (esModuleInterop), o el módulo mismo
    const pdfMakeX: any = (pm as any).default ?? pm;
    const pdfFontsX: any = (pf as any).default ?? pf;

    // braket notation para evitar el error "Cannot assign to import 'vfs'"
    pdfMakeX['vfs'] = pdfFontsX?.pdfMake?.vfs ?? pdfFontsX?.vfs;

    this.pdfMake = pdfMakeX;
  }

  async generarReporteMoodle(
    cursos: any,
    cedula: any,
    nombre: string,
    cursoNombre: string
  ) {
    await this.ensurePdfMake(); // Cargar pdfMake + vfs + fonts
    // ====== NUEVO: helpers de saneo temprano ======
   // ====== SANE0 TEMPRANO (v2): excluir ítems sin nota numérica ======
const hasName = (it: any) => {
  const name = it?.itemName ?? it?.name ?? '';
  return String(name).trim() !== '';
};
const hasNumberGrade = (v: any) => {
  // Acepta 0 (cero) como válido. Rechaza null, '', '-', '—', no-numéricos…
  if (v === 0 || v === '0') return true;
  if (v === null || v === undefined) return false;
  const s = String(v).trim();
  if (!s || s === '-' || s === '—') return false;
  return !isNaN(Number(s));
};

/**
 * Para cada sección:
 *  - Conserva la fila "total" (sin nombre).
 *  - Excluye ítems visibles si su graderaw NO es numérico.
 */
const deepCleanCursos = (cursosArr: any[]): any[] => {
  return (Array.isArray(cursosArr) ? cursosArr : []).map((c) => {
    const gradesObj = c?.grades && typeof c.grades === 'object' ? c.grades : {};
    const cleanedEntries = Object.entries(gradesObj).map(([sec, arr]) => {
      const list = Array.isArray(arr) ? arr : [];
      const cleaned = list.filter((it: any) => {
        if (!hasName(it)) return true;                // total
        if (!hasNumberGrade(it?.graderaw)) return false; // quitar sin nota
        return true;
      });
      return [sec, cleaned];
    });
    return { ...c, grades: Object.fromEntries(cleanedEntries) };
  });
};
    const htmlToPlain = (raw: any): string => {
      if (raw == null) return '—';
      let s = String(raw).trim();
      if (!s) return '—';

      // Reemplazos básicos para conservar saltos
      s = s.replace(/<\/p>\s*<p>/gi, '\n\n'); // separa párrafos
      s = s.replace(/<br\s*\/?>/gi, '\n'); // <br> a salto de línea
      s = s.replace(/<\/p>/gi, '\n\n'); // fin de párrafo
      s = s.replace(/<p[^>]*>/gi, ''); // elimina <p>
      // Quita el resto de tags
      s = s.replace(/<[^>]+>/g, '');
      // Limpieza de espacios
      s = s.replace(/\n{3,}/g, '\n\n').trim();

      return s || '—';
    };
    // Inserta cortes suaves para evitar palabras/líneas larguísimas
    const softWrap = (s: string, every = 28) =>
      (s || '').replace(new RegExp(`(\\S{${every}})`, 'g'), '$1\u200B'); // U+200B = zero-width space

    // ====== Utilidades ======
    const fmt = (v: any) =>
      v !== null && v !== undefined && v !== '' ? v : '—';
    const fmtDate = (v: any) => {
      if (!v) return '—';
      const d = new Date(v);
      if (isNaN(d.getTime())) return String(v);
      const pad = (n: number) => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(
        d.getMonth() + 1
      )}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };
    const show = (v: any) =>
      v === null || v === undefined || v === '' || v === '-' ? '—' : String(v);

    // ====== Imágenes opcionales ======
    let bg: { dataUrl: string; w: number; h: number } | null = null;
    try {
      bg = await this.loadImageTrimTransparent('assets/marca-reportes.png');
    } catch {
      bg = null;
    }

    let logo: { dataUrl: string; w: number; h: number } | null = null;
    try {
      logo = await this.loadImageTrimTransparent('assets/logo.png');
    } catch {
      logo = null;
    }

    // ====== Paleta / estilos base ======
    const prim = '#2b0b83';
    const primSuave = '#EEF4FF';
    const textoSuave = '#6B7280';
    const borde = '#E6E6E6';
    const cardBg = '#FFFFFF';
    const headerBg = '#F7FAFF';
    const zebra = '#FAFAFA';

    const ahora = new Date();
    const listaCursosRaw: any[] = Array.isArray(cursos) ? cursos : [];
const listaCursos: any[] = deepCleanCursos(listaCursosRaw); // <<-- usar la lista limpia

    // ====== Helpers de sección (mismas reglas que la UI) ======
    const getSectionStats = (items: any[]) => {
      const total = items.find(
        (g: any) => !g?.itemName || g.itemName.trim() === ''
      );
      const visibles = items.filter(
        (g: any) => g?.itemName && g.itemName.trim() !== ''
      );

      const maxTotalCalc = visibles.reduce(
        (a: number, g: any) => a + (+g.max || 0),
        0
      );
      const calificados = visibles.filter(
        (g: any) => g.graderaw != null && g.max != null
      );
      const maxCalificado = calificados.reduce(
        (a: number, g: any) => a + (+g.max || 0),
        0
      );
      const score = calificados.reduce(
        (a: number, g: any) => a + (+g.graderaw || 0),
        0
      );

      const baseMaxTotal = total?.max ?? maxTotalCalc;
      const baseScoreTotal = total?.graderaw ?? score;

      const percentSobreCalificados =
        maxCalificado > 0 ? +((100 * score) / maxCalificado).toFixed(2) : null;
      const percentSobreTotal =
        baseMaxTotal > 0
          ? +((100 * baseScoreTotal) / baseMaxTotal).toFixed(2)
          : null;

      return {
        itemsCount: items.length,
        score, // suma de calificados
        maxCalificado, // base calificados
        maxTotal: baseMaxTotal, // base total (o total explícito)
        percentSobreCalificados,
        percentSobreTotal,
        hasExplicitTotal: !!total,
        gradedCount: calificados.length,
        pendingCount: visibles.length - calificados.length,
        visibles, // para tabla (sin el total)
      };
    };

    // ====== Barras (pdfMake) ======
    const barraBase = {
      table: {
        widths: ['*'],
        body: [
          [
            {
              text: '',
              margin: [0, 0, 0, 0] as [number, number, number, number],
            },
          ],
        ],
      },
      layout: {
        hLineWidth: (): number => 0,
        vLineWidth: (): number => 0,
        fillColor: (): string => primSuave,
        paddingLeft: (): number => 0,
        paddingRight: (): number => 0,
        paddingTop: (): number => 6,
        paddingBottom: (): number => 6,
      },
    };

    const barraValor = (percent: number | null) => ({
      table: {
        widths: [
          percent != null
            ? ({ width: `${Math.min(Math.max(percent, 0), 100)}%` } as any)
            : ({ width: 0 } as any),
          '*',
        ],
        body: [[{ text: '', fillColor: prim }, { text: '' }]],
      },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: () => 0,
        paddingRight: () => 0,
        paddingTop: () => 0,
        paddingBottom: () => 0,
      },
      margin: [0, -12, 0, 0],
    });

    // ====== Construcción de tarjetas ======
    const cursoCards = listaCursos.map((c: any, idx: number) => {
      // Estructura esperada: c.grades: { A: [], B: [], Otros: [] }
      const gradesObj =
        c?.grades && typeof c.grades === 'object' ? c.grades : {};
      const secciones = Object.keys(gradesObj);

      // Sub-cards por sección
      const sectionCards = secciones.map((sec) => {
        // Normaliza items de sección
        const raw = Array.isArray(gradesObj[sec]) ? gradesObj[sec] : [];
        const items = raw.map((it: any) => ({
          itemName: it?.itemName ?? it?.name ?? '',
          idnumber: it?.idnumber ?? null,
          graderaw:
            it?.graderaw === '-' || it?.graderaw === '' || it?.graderaw == null
              ? null
              : +it.graderaw,
          max:
            it?.max === '-' || it?.max === '' || it?.max == null
              ? null
              : +it.max,
          gradedategraded: it?.gradedategraded ?? null,
          // Comentario: limpia HTML y además inserta soft-wrap para no “romper” el layout
          comentario: softWrap(htmlToPlain(it?.comentario), 28),
        }));

        const s = getSectionStats(items);

        return {
          margin: [0, 4, 0, 0],
          table: {
            widths: ['*'],
            body: [
              [
                {
                  stack: [
                    // Encabezado sección
                    {
                      margin: [8, 6, 8, 6],
                      columns: [
                        {
                          width: '*',
                          text: `Sección ${sec}`,
                          style: 'sectionTitle',
                        },
                        {
                          width: 'auto',
                          text: `Total ítems: ${s.itemsCount}`,
                          style: 'muted',
                        },
                      ],
                    },

                    // Nota parcial / Avance / Calificados - Pendientes
                    {
                      margin: [8, 0, 8, 6],
                      stack: [
                        {
                          text:
                            s.percentSobreTotal !== null
                              ? `Nota parcial (sobre total): ${s.score} / ${
                                  s.maxTotal
                                } (${s.percentSobreTotal}%)${
                                  s.hasExplicitTotal ? '' : '  • calculado'
                                }`
                              : 'Nota parcial (sobre total): —',
                          style: 'muted',
                        },
                        ...(s.percentSobreCalificados !== null
                          ? [
                              {
                                text: `Avance (solo calificados): ${s.score} / ${s.maxCalificado} (${s.percentSobreCalificados}%)`,
                                style: 'muted',
                              },
                            ]
                          : []),
                        {
                          text: `Calificados: ${s.gradedCount}   •   Pendientes: ${s.pendingCount}`,
                          style: 'muted',
                        },
                      ],
                    },

                    // Barra % sobre total
                    barraBase,
                    barraValor(s.percentSobreTotal),

                    // Tabla de ítems (solo visibles, sin el total)
                    {
                      margin: [0, 10, 0, 0],
                      table: {
                        headerRows: 1,
                        widths: ['*', 40, 40, 36, 100, 140],

                        body: [
                          [
                            { text: 'Actividad', style: 'th' },
                            { text: 'Nota', style: 'th', alignment: 'right' },
                            { text: 'Máx', style: 'th', alignment: 'right' },
                            { text: '%', style: 'th', alignment: 'right' },
                            { text: 'Fecha', style: 'th', alignment: 'right' },
                            { text: 'Comentario', style: 'th' },
                          ],
                          ...s.visibles.map((it: any) => {
                            const p =
                              it.graderaw != null && it.max && it.max > 0
                                ? Math.round(
                                    (it.graderaw / it.max) * 100 * 100
                                  ) / 100
                                : null;
                            return [
                              {
                                text: `${show(it.itemName)}  ·  ${show(
                                  it.idnumber
                                )}`,
                                style: 'td',
                              },
                              {
                                text: show(it.graderaw),
                                alignment: 'right',
                                style: 'td',
                              },
                              {
                                text: show(it.max),
                                alignment: 'right',
                                style: 'td',
                              },
                              {
                                text: p != null ? `${p}%` : '—',
                                alignment: 'right',
                                style: 'td',
                              },
                              {
                                text: show(it.gradedategraded),
                                alignment: 'right',
                                style: 'td',
                              },
                              {
                                text: show(it.comentario),
                                style: 'td',
                                noWrap: false,
                              },
                            ];
                          }),
                          [
                            { text: 'Total sección', style: 'tdTotal' },
                            {
                              text: show(s.score),
                              alignment: 'right',
                              style: 'tdTotal',
                            },
                            {
                              text: show(s.maxTotal),
                              alignment: 'right',
                              style: 'tdTotal',
                            },
                            {
                              text:
                                s.percentSobreTotal !== null
                                  ? `${s.percentSobreTotal}%`
                                  : '—',
                              alignment: 'right',
                              style: 'tdTotal',
                            },
                            { text: '', alignment: 'right', style: 'tdTotal' }, // fecha vacío
                            { text: '', style: 'tdTotal' }, // comentario vacío
                          ],
                        ],
                      },
                      layout: {
                        fillColor: (ri: number): string | null =>
                          ri === 0 ? prim : ri % 2 === 0 ? zebra : null,
                        hLineColor: (): string => borde,
                        vLineColor: (): string => borde,
                        hLineWidth: (ri: number, node: any): number =>
                          ri === 0 || ri === node.table.body.length ? 0.8 : 0.5,
                        vLineWidth: (): number => 0.5,
                        paddingLeft: (): number => 6,
                        paddingRight: (): number => 6,
                        paddingTop: (): number => 6,
                        paddingBottom: (): number => 6,
                      },

                      dontBreakRows: true,
                      keepWithHeaderRows: 1,
                    },
                  ],
                },
              ],
            ],
          },
          layout: {
            hLineWidth: () => 0.8,
            vLineWidth: () => 0.8,
            hLineColor: () => '#F3F4F6',
            vLineColor: () => '#F3F4F6',
            fillColor: () => cardBg,
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        };
      });

      // Card del curso (header + sections)
      return {
        margin: [0, idx === 0 ? 0 : 10, 0, 0],
        table: {
          widths: ['*'],
          body: [
            [
              {
                stack: [
                  // Encabezado curso
                  {
                    fillColor: headerBg,
                    margin: [10, 10, 10, 10],
                    columns: [
                      {
                        width: '*',
                        stack: [
                          {
                            text:
                              c?.fullname || c?.shortname || `Curso ${idx + 1}`,
                            style: 'courseTitle',
                          },
                          { text: show(c?.shortname), style: 'muted' },
                        ],
                      },
                      // En V2 no mostramos total de curso (porque se mide por sección)
                      { width: 'auto', text: '', style: 'mutedStrong' },
                    ],
                  },
                  ...sectionCards,
                ],
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 0.8,
          vLineWidth: () => 0.8,
          hLineColor: () => '#F3F4F6',
          vLineColor: () => '#F3F4F6',
          fillColor: () => cardBg,
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 0,
          paddingBottom: () => 0,
        },
      };
    });

    // ====== DocDefinition ======
    const docDefinition: any = {
      pageSize: 'A4',
      pageMargins: [28, 100, 28, 60],
      defaultStyle: { font: 'Roboto', fontSize: 9, color: '#2B2B2B' },

      images: {
        ...(bg ? { fondo: bg.dataUrl } : {}),
        ...(logo ? { logo: logo.dataUrl } : {}),
      },

      ...(bg
        ? {
            background: (_page: number, pageSize: any) => {
              const bleed = 2;
              return {
                image: 'fondo',
                width: pageSize.width + bleed * 2,
                height: pageSize.height + bleed * 2,
                absolutePosition: { x: -bleed, y: -bleed },
              };
            },
          }
        : {}),

      header: (_currentPage: number, _pageCount: number) => ({
        margin: [28, 28, 28, 10],
        stack: [
          {
            table: {
              widths: ['*', '*'],
              body: [
                [
                  { text: `NOMBRE: ${fmt(nombre)}`, style: 'chipLabel' },
                  {
                    text: `CÉDULA: ${fmt(cedula)}`,
                    style: 'chipLabel',
                    alignment: 'right',
                  },
                ],
              ],
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 10,
              paddingRight: () => 10,
              paddingTop: () => 6,
              paddingBottom: () => 6,
              fillColor: () => primSuave,
            },
            margin: [0, 0, 0, 4],
          },
          {
            table: {
              widths: ['auto', '*'],
              body: [
                [
                  { text: 'CURSO', style: 'chipLabel' },
                  { text: String(fmt(cursoNombre)), style: 'chipValue' },
                ],
              ],
            },
            layout: {
              hLineWidth: () => 0,
              vLineWidth: () => 0,
              paddingLeft: () => 10,
              paddingRight: () => 10,
              paddingTop: () => 6,
              paddingBottom: () => 6,
              fillColor: () => primSuave,
            },
            margin: [0, 0, 0, 4],
          },
          {
            columns: [
              { text: `Cursos: ${listaCursos.length}`, style: 'muted' },
              {
                text: `Generado: ${fmtDate(ahora)}`,
                style: 'muted',
                alignment: 'right',
              },
            ],
            margin: [0, 2, 0, 0],
          },
        ],
      }),

      footer: (currentPage: number, pageCount: number) => ({
        margin: [28, 0, 28, 16],
        columns: [
          {
            text: `Generado por el sistema • ${fmtDate(ahora)}`,
            style: 'foot',
          },
          {
            text: `Página ${currentPage} de ${pageCount}`,
            alignment: 'right',
            style: 'foot',
          },
        ],
      }),

      content: [...cursoCards],

      styles: {
        headerTitle: { fontSize: 16, bold: true, color: prim },
        sectionTitle: { fontSize: 11, bold: true, color: '#111111' },

        chipLabel: { fontSize: 8, color: textoSuave, bold: true },
        chipValue: { fontSize: 10, color: '#111111' },
        muted: { fontSize: 9, color: textoSuave },

        foot: { fontSize: 8, color: '#808080' },
        courseTitle: { fontSize: 12, bold: true, color: prim },
        mutedStrong: { fontSize: 10, color: textoSuave, bold: true },
        th: { bold: true, color: '#FFFFFF' },
        td: { fontSize: 9 },
        tdTotal: { bold: true, fontSize: 9 },
      },
    };

    // Descargar / abrir
    this.pdfMake.createPdf(docDefinition).getBlob((blob: Blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    });
  }

  async generarFichaOV(e: any, asistente: any) {
    await this.ensurePdfMake();

    // ====== CONFIG ======
    const WATERMARK_SRC = 'assets/marca-reportes.png'; // ← tu imagen de marca de agua (centrada)
    const LOGO_SRC = 'assets/logo.png'; // ← fallback si no existe la anterior

    // ====== Carga de imágenes (marca de agua / logo) ======
    // Fondo full-bleed
    let bg: { dataUrl: string; w: number; h: number } | null = null;
    try {
      bg = await this.getImageAsDataUrl('assets/marca-reportes.png'); // <-- tu arte de fondo
    } catch {
      bg = null;
    }

    // ===== Utilidades =====
    const fmtDateTime = (v: any) => {
      try {
        const d = new Date(v);
        if (isNaN(d.getTime())) return String(v ?? '—');
        return new Intl.DateTimeFormat('es-EC', {
          dateStyle: 'medium',
          timeStyle: 'short',
        }).format(d);
      } catch {
        return String(v ?? '—');
      }
    };
    const fmtDate = (v: any) => {
      try {
        const d = new Date(v);
        if (isNaN(d.getTime())) return String(v ?? '—');
        return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(
          d
        );
      } catch {
        return String(v ?? '—');
      }
    };
    const show = (v: any) =>
      v === null || v === undefined || v === '' ? '—' : String(v);

    const etapaLabel = (et: string) => {
      switch (et) {
        case 'SIN_CITA':
          return 'Sin cita asignada';
        case 'PRIMERA':
          return 'Primera cita';
        case 'SEGUNDA':
          return 'Segunda cita';
        case 'TERCERA':
          return 'Tercera cita';
        case 'CUARTA':
          return 'Cuarta cita';
        default:
          return show(et);
      }
    };
    const estadoLabel = (s?: string | null) => {
      switch (s) {
        case 'EN_PROCESO':
          return 'En proceso';
        case 'COMPLETA':
          return 'Completa';
        case 'NO_ASISTE':
          return 'No asiste';
        case 'REAGENDAMIENTO':
          return 'Reagendamiento';
        default:
          return '—';
      }
    };

    // ===== Paleta / estilos base =====
    const prim = '#0e3a66';
    const primSuave = '#EEF4FF';
    const textoSuave = '#6B7280';
    const borde = '#E6E6E6';
    const cardBg = '#FFFFFF';
    const headerBg = '#F7FAFF';
    const zebra = '#FAFAFA';

    // ===== Datos cabecera =====
    const cedula = show(e?.cedula);
    const nombre = show(e?.nombre);
    const cursoNombre = show(asistente?.cursoNombre);
    const dealId = show(asistente?.negocio || e?.dealId);
    const etapaActual = etapaLabel(e?.etapaActual);
    const siguienteCita = e?.siguienteCitaISO
      ? fmtDateTime(e.siguienteCitaISO)
      : '—';
    const generado = fmtDateTime(new Date());

    // ===== Helper fila simple =====
    const infoRow = (label: string, value: string) => ({
      columns: [
        { width: 140, text: label, style: 'muted' },
        { width: '*', text: value, style: 'td' },
      ],
      margin: [0, 2, 0, 2],
    });

    // ===== Bloque por etapa =====
    const etapaBlock = (
      key: 'primera' | 'segunda' | 'tercera' | 'cuarta',
      titulo: string
    ) => {
      const st = e?.etapas?.[key] ?? {
        estado: null,
        fechaISO: null,
        comentario: null,
        logs: [],
      };
      const logs = Array.isArray(st.logs) ? st.logs : [];

      return {
        margin: [0, 10, 0, 0],
        table: {
          widths: ['*'],
          body: [
            [
              {
                stack: [
                  {
                    fillColor: headerBg,
                    margin: [10, 10, 10, 10],
                    columns: [
                      {
                        width: '*',
                        text: `${titulo} cita`,
                        style: 'sectionTitle',
                      },
                      {
                        width: 'auto',
                        alignment: 'right',
                        text: `Estado: ${estadoLabel(
                          st.estado
                        )} · Fecha: ${show(
                          st.fechaISO ? fmtDateTime(st.fechaISO) : '—'
                        )}`,
                        style: 'mutedStrong',
                      },
                    ],
                  },
                /*   {
                    margin: [10, 0, 10, 6],
                    text: `Comentario: ${show(st.comentario)}`,
                    style: 'td',
                  }, */
                  {
                    margin: [0, 6, 0, 0],
                    table: {
                      headerRows: 1,
                      widths: [120, 120, 120, '*'],
                      body: [
                        [
                          { text: 'Estado', style: 'th' },
                          { text: 'Fecha cita', style: 'th' },
                          { text: 'Registrado', style: 'th' },
                          { text: 'Comentario', style: 'th' },
                        ],
                        ...logs.map((l: any) => [
                          { text: estadoLabel(l?.estado), style: 'td' },
                          {
                            text: show(
                              l?.fechaISO ? fmtDateTime(l.fechaISO) : '—'
                            ),
                            style: 'td',
                          },
                          {
                            text: show(l?.tsISO ? fmtDateTime(l.tsISO) : '—'),
                            style: 'td',
                          },
                          { text: show(l?.comentario), style: 'td' },
                        ]),
                      ],
                    },
                    layout: {
                      fillColor: (ri: number) =>
                        ri === 0 ? prim : ri % 2 === 0 ? zebra : null,
                      hLineColor: () => borde,
                      vLineColor: () => borde,
                      hLineWidth: (ri: number, node: any) =>
                        ri === 0 || ri === node.table.body.length ? 0.8 : 0.5,
                      vLineWidth: () => 0.5,
                      paddingLeft: () => 6,
                      paddingRight: () => 6,
                      paddingTop: (ri: number) => (ri === 0 ? 8 : 6),
                      paddingBottom: (ri: number) => (ri === 0 ? 8 : 6),
                    },
                    dontBreakRows: true,
                    keepWithHeaderRows: 1,
                  },
                ],
              },
            ],
          ],
        },
        layout: {
          hLineWidth: () => 0.8,
          vLineWidth: () => 0.8,
          hLineColor: () => '#F3F4F6',
          vLineColor: () => '#F3F4F6',
          fillColor: () => cardBg,
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 0,
          paddingBottom: () => 0,
        },
      };
    };

    // ===== Documento =====
    const docDefinition: any = {
      pageSize: 'A4',
      pageMargins: [28, 25, 28, 60],
      defaultStyle: { font: 'Roboto', fontSize: 9, color: '#2B2B2B' },

      // Marca de agua centrada (usa WATERMARK_SRC o LOGO como fallback)
      images: {
        ...(bg ? { fondo: bg.dataUrl } : {}),
      },

      // 🔹 Fondo A4 full-bleed con recorte (COVER)
      ...(bg
        ? {
            background: (_page: number, pageSize: any) => {
              const bleed = 2;
              return {
                image: 'fondo',
                width: pageSize.width + bleed * 2,
                height: pageSize.height + bleed * 2,
                absolutePosition: { x: -bleed, y: -bleed },
                // opacity: 0.12,
              };
            },
          }
        : {}),

      header: (_currentPage: number, _pageCount: number, _pageSize: any) => ({
        margin: [28, 20, 28, 0],
        stack: [
          { text: 'FICHA DE ORIENTACIÓN VOCACIONAL', style: 'headerTitle' },
        ],
      }),

      footer: (currentPage: number, pageCount: number) => ({
        margin: [28, 0, 28, 16],
        columns: [
          { text: `Generado por el sistema • ${generado}`, style: 'foot' },
          {
            text: `Página ${currentPage} de ${pageCount}`,
            alignment: 'right',
            style: 'foot',
          },
        ],
      }),

      content: [
        {
          table: {
            widths: ['*'],
            body: [
              [
                {
                  stack: [
                    {
                      fillColor: headerBg,
                      margin: [10, 10, 10, 10],
                      columns: [
                        {
                          width: '*',
                          text: 'Resumen del estudiante',
                          style: 'sectionTitle',
                        },
                        {
                          width: 'auto',
                          alignment: 'right',
                          text: `Etapa actual: ${etapaActual}`,
                          style: 'mutedStrong',
                        },
                      ],
                    },
                    {
                      margin: [10, 0, 10, 8],
                      stack: [
                        infoRow('Cédula', cedula),
                        infoRow('Nombre', nombre),
                        infoRow('Curso', cursoNombre),
                        infoRow('Deal/Negocio', dealId),
                        infoRow('Siguiente cita', siguienteCita),
                      ],
                    },
                  ],
                },
              ],
            ],
          },
          layout: {
            hLineWidth: () => 0.8,
            vLineWidth: () => 0.8,
            hLineColor: () => '#F3F4F6',
            vLineColor: () => '#F3F4F6',
            fillColor: () => cardBg,
            paddingLeft: () => 0,
            paddingRight: () => 0,
            paddingTop: () => 0,
            paddingBottom: () => 0,
          },
        },

        etapaBlock('primera', 'Primera'),
        etapaBlock('segunda', 'Segunda'),
        etapaBlock('tercera', 'Tercera'),
        etapaBlock('cuarta', 'Cuarta'),
      ],

      styles: {
        headerTitle: { fontSize: 16, bold: true, color: prim },
        sectionTitle: { fontSize: 12, bold: true, color: prim },
        chip: { fontSize: 9, color: prim },
        foot: { fontSize: 8, color: '#808080' },
        muted: { fontSize: 9, color: textoSuave },
        mutedStrong: { fontSize: 10, color: textoSuave, bold: true },
        th: { bold: true, color: '#FFFFFF' },
        td: { fontSize: 9 },
      },
    };

    // Descargar / abrir
    this.pdfMake.createPdf(docDefinition).getBlob((blob: Blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    });
  }

  private getImageAsDataUrl(
    src: string
  ): Promise<{ dataUrl: string; w: number; h: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        resolve({
          dataUrl: canvas.toDataURL('image/png'),
          w: img.naturalWidth,
          h: img.naturalHeight,
        });
      };
      img.onerror = reject;
      img.src = src;
    });
  }
  private async getImageAsDataUrlWithSize(
    src: string
  ): Promise<{ dataUrl: string; w: number; h: number }> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous'; // por si acaso
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0);
          const dataUrl = canvas.toDataURL('image/png');
          resolve({ dataUrl, w: img.naturalWidth, h: img.naturalHeight });
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = reject;
      img.src = src;
    });
  }
  private async loadImageTrimTransparent(
    src: string
  ): Promise<{ dataUrl: string; w: number; h: number }> {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = src;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    // Dibujar en canvas
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    // Leer pixeles para detectar bounding box sin transparencia
    const { data } = ctx.getImageData(0, 0, w, h);
    let top = 0,
      left = 0,
      right = w - 1,
      bottom = h - 1;
    const rowHasInk = (y: number) => {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] !== 0) return true; // alfa > 0
      }
      return false;
    };
    const colHasInk = (x: number) => {
      for (let y = 0; y < h; y++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] !== 0) return true;
      }
      return false;
    };

    while (top <= bottom && !rowHasInk(top)) top++;
    while (bottom >= top && !rowHasInk(bottom)) bottom--;
    while (left <= right && !colHasInk(left)) left++;
    while (right >= left && !colHasInk(right)) right--;

    // Si todo es transparente, devolver original
    if (right < left || bottom < top) {
      return { dataUrl: canvas.toDataURL('image/png'), w, h };
    }

    const cropW = right - left + 1;
    const cropH = bottom - top + 1;

    // Recortar
    const out = document.createElement('canvas');
    out.width = cropW;
    out.height = cropH;
    const octx = out.getContext('2d')!;
    octx.drawImage(canvas, left, top, cropW, cropH, 0, 0, cropW, cropH);

    return { dataUrl: out.toDataURL('image/png'), w: cropW, h: cropH };
  }

  private async loadExternalImage(url: string): Promise<string> {
    // Devuelve un dataURL (base64) para usarlo en pdfMake
    const res = await fetch(url, { mode: 'cors' });
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }
}
