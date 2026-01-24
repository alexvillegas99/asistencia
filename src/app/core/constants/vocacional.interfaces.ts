// vocacional.interfaces.ts

/** Etapas posibles del proceso de orientación */
export enum EtapaActual {
  SIN_CITA = 'SIN_CITA',
  PRIMERA = 'PRIMERA',
  SEGUNDA = 'SEGUNDA',
  TERCERA = 'TERCERA',
  CUARTA = 'CUARTA',
}

/** Estados por cada cita (no aplica para SIN_CITA) */
export enum EstadoCita {
  EN_PROCESO = 'EN_PROCESO',
  COMPLETA = 'COMPLETA',
  NO_ASISTE = 'NO_ASISTE',
  REAGENDAMIENTO = 'REAGENDAMIENTO',
}

/** Claves de etapas que almacenan datos de cita */
export type EtapaKey = 'primera' | 'segunda' | 'tercera' | 'cuarta';

/** Información de una cita en una etapa */
export interface CitaEtapa {
  /** Estado de la cita (opcional mientras no se defina) */
  estado?: EstadoCita | null;
  /** Fecha/hora del evento (agendado, completado, no asistió o reagendado) en ISO-8601 */
  fechaISO?: string | null;
  /** Comentario libre del psicólogo */
  comentario?: string | null;
  /** Última actualización (ISO-8601), útil para auditoría */
  ultimaActualizacionISO?: string | null;
}

/** Contenedor de todas las etapas con sus datos */
export type EtapasCitas = Record<EtapaKey, CitaEtapa>;

/** Estudiante dentro del módulo */
export interface Estudiante {
  id: string;           // UUID/ID interno
  cedula: string;
  nombre: string;
  paralelo: string;     // p.ej. "A", "B", etc.
  dealId: string;       // ID de la negociación en Bitrix
  etapaActual: EtapaActual; // Por defecto: SIN_CITA
  etapas: EtapasCitas;  // Datos por etapa
  /** Link al scheduler (Calendly u otro). Opcional */
  schedulerUrl?: string | null;
}

/** Payload para sincronización con Bitrix (crear/actualizar campos de la negociación) */
export interface BitrixSyncPayload {
  estudianteId: string;
  dealId: string;
  /** Etapa a reportar (no incluye SIN_CITA) */
  etapa: Exclude<EtapaActual, EtapaActual.SIN_CITA>;
  estado: EstadoCita;
  fechaISO: string;       // ISO-8601
  comentario?: string;    // opcional
}

/** Filtros básicos para el listado */
export interface FiltroListado {
  paralelo?: string;
  etapa?: EtapaActual;
  /** Búsqueda por nombre o cédula */
  search?: string;
}

/** Estadística por paralelo */
export interface StatsParalelo {
  paralelo: string;
  total: number;
  sinCita: number;
  primera: number;
  segunda: number;
  tercera: number;
  cuarta: number;
  /** (total - sinCita) / total * 100 */
  porcentajeConCitas: number;
}

/** Conteo por estado (agregación global o por paralelo) */
export interface ConteoPorEstado {
  estado: EstadoCita;
  cantidad: number;
  porcentaje: number; // 0..100
}

/** Resumen global de estadísticas */
export interface StatsGlobal {
  totalEstudiantes: number;
  porEtapa: {
    sinCita: number;
    primera: number;
    segunda: number;
    tercera: number;
    cuarta: number;
  };
  porEstado?: ConteoPorEstado[]; // opcional
  porParalelo: StatsParalelo[];
}

/** Entrada de actualización desde UI (formulario de una etapa) */
export interface CitaUpdateInput {
  estudianteId: string;
  etapa: EtapaKey;
  estado: EstadoCita;
  fechaISO: string;
  comentario?: string;
}
