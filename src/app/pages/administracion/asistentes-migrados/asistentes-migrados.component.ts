
import { Component, OnDestroy, OnInit } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Subject, debounceTime, of, takeUntil, delay } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AsistentesService } from '../../../services/asistentes.service';

interface AsistenteMigrado {
  _id: string;
  cedula: string;
  nombre: string;
  curso?: string;
  estado?: boolean;
  asistencias?: number;
  inasistencias?: number;
  asistenciasInactivas?: number;
  asistenciasAdicionales?: number;
  createdAtEcuador?: string;
}
interface PaginatedResp<T> {
  ok: boolean; data: T[]; page: number; limit: number; total: number; totalPages: number;
}

@Component({
  selector: 'app-asistentes-migrados',
  standalone: true,
  imports: [CommonModule,FormsModule],
  templateUrl: './asistentes-migrados.component.html',
  styleUrl: './asistentes-migrados.component.scss'
})
export class AsistentesMigradosComponent {
 migrados: AsistenteMigrado[] = [];
  loading = false;

  searchTerm = '';
  page = 1;
  limit = 10;
  total = 0;
  totalPages = 1;
  pages: number[] = [];
  pageSizes = [10, 20, 50, 100];

  private destroy$ = new Subject<void>();
  private search$ = new Subject<void>();

  constructor(private asistentesService: AsistentesService) {}

  ngOnInit(): void {
    this.search$.pipe(debounceTime(300), takeUntil(this.destroy$)).subscribe(() => {
      this.page = 1;
      this.reload();
    });
    this.reload();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onSearchChange() { this.search$.next(); }

  changePage(p: number) {
    if (p < 1 || p > this.totalPages || p === this.page) return;
    this.page = p;
    this.reload();
  }

  volver() { window.history.back(); }

  private reload() {
    this.loading = true;
    this.asistentesService.buscarMigrados({
      page: this.page,
      limit: this.limit,
      filter: this.searchTerm?.trim() || ''
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: (res:any) => {
        this.migrados = res.data;
        this.page = res.page;
        this.limit = res.limit;
        this.total = res.total;
        this.totalPages = res.totalPages;
        this.pages = this.buildPages(this.page, this.totalPages);
        this.loading = false;
      },
      error: () => {
        this.migrados = [];
        this.total = 0;
        this.totalPages = 1;
        this.pages = [1];
        this.loading = false;
      }
    });
  }

  private buildPages(current: number, total: number): number[] {
    const delta = 2;
    const start = Math.max(1, current - delta);
    const end = Math.min(total, current + delta);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    if (!pages.includes(1)) pages.unshift(1);
    if (!pages.includes(total)) pages.push(total);
    return Array.from(new Set(pages));
  }
  downloading = false;

exportarXls() {
  this.downloading = true;
  const filtro = this.searchTerm?.trim() || '';
  this.asistentesService.descargarMigradosExcel(filtro).subscribe({
    next: (blob) => this.saveBlob(blob, `asistentes_migrados_${new Date().toISOString().slice(0,10)}.xls`),
    error: () => this.downloading = false
  });
}

exportarXlsTodos() {
  this.downloading = true;
  this.asistentesService.descargarMigradosExcelTodos().subscribe({
    next: (blob) => this.saveBlob(blob, `asistentes_migrados_TODO_${new Date().toISOString().slice(0,10)}.xls`),
    error: () => this.downloading = false
  });
}

private saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  a.remove(); URL.revokeObjectURL(url);
  this.downloading = false;
}

}
