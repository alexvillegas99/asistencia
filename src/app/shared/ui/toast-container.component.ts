import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from './toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
  <div class="fixed top-3 right-3 z-[1000] flex flex-col gap-2 w-80">
    <div *ngFor="let t of toast.toasts()" class="rounded-xl px-4 py-3 shadow border text-sm"
         [class.bg-green-50]="t.type==='success'"
         [class.bg-red-50]="t.type==='error'"
         [class.bg-blue-50]="t.type==='info'"
         [class.bg-yellow-50]="t.type==='warning'">
      <div class="flex items-start gap-3">
        <div class="font-medium capitalize">{{t.type}}</div>
        <div class="flex-1">{{t.text}}</div>
        <button class="opacity-60 hover:opacity-100" (click)="toast.dismiss(t.id)">✕</button>
      </div>
    </div>
  </div>
  `,
})
export class ToastContainerComponent { toast = inject(ToastService); }
