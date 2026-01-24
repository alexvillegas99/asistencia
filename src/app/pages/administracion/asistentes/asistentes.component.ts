// asistentes.component.ts (contenedor)
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CursosVisorComponent } from './componentes/cursos-visor/cursos-visor.component';
import { CursoAsistentesComponent } from './componentes/curso-asistentes/curso-asistentes.component';

@Component({
  selector: 'app-asistentes',
  standalone: true,
  imports: [CommonModule, CursosVisorComponent, CursoAsistentesComponent],
  template: `
    <app-cursos-visor *ngIf="!selectedCurso"
      (window:cursoSeleccionado)="onCursoSeleccionado($event)"></app-cursos-visor>

    <app-curso-asistentes *ngIf="selectedCurso"
      [selectedCurso]="selectedCurso"
      (volver)="selectedCurso = null"></app-curso-asistentes>
  `,
})
export class AsistentesComponent {
  selectedCurso: any = null;
  onCursoSeleccionado(ev: any) {
    this.selectedCurso = ev?.detail;
  }
}
