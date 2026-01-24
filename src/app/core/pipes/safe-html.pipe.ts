import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import DOMPurify from 'dompurify';

@Pipe({ name: 'safeHtml', standalone: true })
export class SafeHtmlPipe implements PipeTransform {
  constructor(private readonly sanitizer: DomSanitizer) {}

  transform(raw: string | null | undefined): SafeHtml {
    if (!raw) return '';
    const clean = DOMPurify.sanitize(raw, {
  ALLOWED_TAGS: [
    'p','b','strong','i','em','u','s','span','br','hr',
    'h1','h2','h3','h4','h5','h6',
    'ul','ol','li','blockquote',
    'pre','code',
    'a','img',
    // 👇 tablas y envoltorios que usa CKEditor
    'figure','caption','table','thead','tbody','tfoot','tr','th','td',
    'colgroup','col',
    'div'
  ],
  ALLOWED_ATTR: [
    'href','target','rel','class','style',
    'src','alt','title','width','height','loading','colspan','rowspan','scope'
  ],
});

    return this.sanitizer.bypassSecurityTrustHtml(clean);
  }
}
