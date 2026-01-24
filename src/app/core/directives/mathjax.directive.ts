import { Directive, ElementRef, Input, OnChanges, SimpleChanges } from '@angular/core';

declare const MathJax: any;

@Directive({
  selector: '[appMathjax]',
  standalone: true,
})
export class MathjaxDirective implements OnChanges {
  @Input('appMathjax') content = '';

  constructor(private el: ElementRef) {}

  ngOnChanges(changes: SimpleChanges) {
    if (changes['content']) {
      console.log('🧩 [MathJaxDirective] Nuevo contenido detectado:', this.content);
      this.el.nativeElement.innerHTML = this.content || '';
      this.renderMath();
    }
  }

  private renderMath() {
    if ((window as any).MathJax) {
      console.log('🔢 [MathJaxDirective] Renderizando con MathJax...');
      MathJax.typesetPromise([this.el.nativeElement])
        .then(() => console.log('✅ [MathJaxDirective] Render completado.'))
        .catch((err: any) => console.error('❌ [MathJaxDirective] Error en renderizado:', err));
    } else {
      console.warn('⚠️ [MathJaxDirective] MathJax no está cargado aún.');
    }
  }
}
