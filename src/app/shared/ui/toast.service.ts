import { Injectable, signal } from '@angular/core';

export type Toast = { id: number; type: 'success'|'error'|'info'|'warning'; text: string; timeout?: number };
@Injectable({ providedIn: 'root' })
export class ToastService {
  toasts = signal<Toast[]>([]);
  private id = 1;
  show(text: string, type: Toast['type']='info', timeout=3000) {
    const t: Toast = { id: this.id++, text, type, timeout };
    this.toasts.update(list => [...list, t]);
    if (timeout) setTimeout(()=> this.dismiss(t.id), timeout);
  }
  success(t: string, ms=2500) { this.show(t, 'success', ms); }
  error(t: string, ms=3500)   { this.show(t, 'error', ms); }
  info(t: string, ms=2500)    { this.show(t, 'info', ms); }
  warning(t: string, ms=3000) { this.show(t, 'warning', ms); }
  dismiss(id: number) { this.toasts.update(list => list.filter(x=>x.id!==id)); }
}
