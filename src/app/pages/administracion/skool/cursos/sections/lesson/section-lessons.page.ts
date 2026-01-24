import {
  Component,
  computed,
  inject,
  OnDestroy,
  signal,
  HostListener,
  ElementRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import {
  DragDropModule,
  CdkDragDrop,
  moveItemInArray,
} from '@angular/cdk/drag-drop';
import Hls from 'hls.js';
import {
  LessonAdminService,
  SkoolLesson,
  LessonStatus,
} from './lesson-admin.service';
import { ToastService } from '../../../../../../shared/ui/toast.service';
import { MediaUploadService } from '../../../../../../services/media-upload.service';
import { SafeUrlPipe } from '../../../../../../core/pipes/safe-url.pipe';
// en tu componente .ts
import { CKEditorModule } from '@ckeditor/ckeditor5-angular';
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Pipe, PipeTransform } from '@angular/core';
import DOMPurify from 'dompurify';
import { SafeHtmlPipe } from '../../../../../../core/pipes/safe-html.pipe';


@Component({
  selector: 'app-section-lessons',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    DragDropModule,
    SafeUrlPipe,
    CKEditorModule,
    SafeHtmlPipe
  ],
  templateUrl: './section-lessons.page.html',
})
export class SectionLessonsPage implements OnDestroy {

  safe(html?: string): SafeHtml {
    if (!html) return '';
    const clean = DOMPurify.sanitize(html, { /* mismas allowlists si quieres */ });
    return this.sanitizer.bypassSecurityTrustHtml(clean);
  }
  transform(raw: string | null | undefined): SafeHtml {
    if (!raw) return '';
    const clean = DOMPurify.sanitize(raw, {
      ALLOWED_TAGS: [
        'p',
        'b',
        'strong',
        'i',
        'em',
        'u',
        's',
        'span',
        'br',
        'hr',
        'h1',
        'h2',
        'h3',
        'h4',
        'h5',
        'h6',
        'ul',
        'ol',
        'li',
        'blockquote',
        'pre',
        'code',
        'a',
        'img',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'div',
      ],
      ALLOWED_ATTR: [
        'href',
        'target',
        'rel',
        'class',
        'style',
        'src',
        'alt',
        'title',
        'width',
        'height',
        'loading',
      ],
      // Evita javascript: en href/src
      ALLOW_ARIA_ATTR: true,
      ALLOW_UNKNOWN_PROTOCOLS: false,
    });

    return this.sanitizer.bypassSecurityTrustHtml(clean);
  }
  public Editor: any = ClassicEditor;
  public ckConfig: any = {
    toolbar: {
      items: [
        // ========= Básicos / formato =========
        'undo',
        'redo',
        '|',
        'selectAll',
        'findAndReplace',
        '|',
        'heading',
        '|',
        'bold',
        'italic',
        'underline',
        'strikethrough',
        'subscript',
        'superscript',
        'removeFormat',
        '|',
        'fontFamily',
        'fontSize',
        'fontColor',
        'fontBackgroundColor',
        'highlight',
        '|',
        'alignment',
        'outdent',
        'indent',
        '|',
        'fontColor',
        'fontBackgroundColor',
        '|',
        // ========= Listas =========
        'bulletedList',
        'numberedList',
        'todoList',
        '|',
        // ========= Enlaces / citas / líneas =========
        'link',
        'blockQuote',
        'horizontalLine',
        'pageBreak',
        '|',
        // ========= Código =========
        'code',
        'codeBlock',
        'sourceEditing',
        '|',
        // ========= Tablas =========
        'insertTable',
        'tableColumn',
        'tableRow',
        'mergeTableCells',
        '|',
        // ========= Imágenes / Media =========
        /*   'imageUpload','imageInsert','imageTextAlternative','imageStyle:inline','imageStyle:block','imageStyle:side','|',
         */ 'mediaEmbed',
        '|',
        // ========= Especiales =========
        'specialCharacters',
        '|',
        // ========= (Premium - opcional) =========
        // 'exportPDF','exportWord','trackChanges','comment','review','revisionHistory'
      ],
      shouldNotGroupWhenFull: true,
    },
    /*   image: {
      toolbar: [
        'imageTextAlternative','toggleImageCaption',
        'imageStyle:inline','imageStyle:block','imageStyle:side','linkImage'
      ]
    }, */
    table: {
      contentToolbar: [
        'tableColumn',
        'tableRow',
        'mergeTableCells',
        'splitTableCellVertically',
        'splitTableCellHorizontally',
      ],
    },
    link: {
      decorators: {
        addTargetToExternalLinks: true,
        defaultProtocol: 'https://',
        toggleDownloadable: {
          mode: 'manual',
          label: 'Descargable',
          attributes: {
            download: 'file',
          },
        },
      },
    },
    htmlSupport: {
      // Permitir HTML extra si lo necesitas:
      allow: [
        {
          name: /.*/,
          attributes: true,
          classes: true,
          styles: true,
        },
      ],
    },
    placeholder: 'Escribe el contenido de la lección…',
    // Evita pegar estilos raros de Office:
    removePlugins: [
      // Quita lo que no vayas a usar (ejemplo):
      // 'CKBox','EasyImage','RealTimeCollaborativeComments','RealTimeCollaborativeTrackChanges','PresenceList',
      // 'Comments','TrackChanges','RevisionHistory','Pagination','WProofreader',
      // 'SlashCommand','Template','DocumentOutline'
    ],
  };

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private svc = inject(LessonAdminService);
  private toast = inject(ToastService);
  private media = inject(MediaUploadService);
  constructor(
    private elRef: ElementRef,
    private readonly sanitizer: DomSanitizer
  ) {}

  /** IDs de ruta */
  courseId = signal<string>('');
  sectionId = signal<string>('');

  /** Estado de lista */
  loading = signal(false);
  savingOrder = signal(false);
  items = signal<any[]>([]);
  q = signal('');
  status = signal<'' | LessonStatus>(''); // filtro por estado
  dirtyOrder = signal(false);

  /** Modal / Formulario */
  showModal = signal(false);
  isEditing = signal(false);
  editId = signal<string | null>(null);
  form = signal<{
    title: string;
    content: string;
    durationSec: number;
    isPreview: boolean;
    status: LessonStatus;
  }>({
    title: '',
    content: '',
    durationSec: 0,
    isPreview: false,
    status: 'draft',
  });

  /** Video opcional */
  videoFile = signal<File | null>(null);
  videoUploading = signal(false);
  videoProgress = signal(0);
  videoMediaId = signal<string>('');
  videoKey = signal<string>('');

  /** Adjuntos en form */
  formAttachments = signal<any[]>([]);
  docsUploading = signal(false);
  docsProgress = signal(0);

  /** Filtro combinado (q + status) */
  filtered = computed(() => {
    const term = this.q().trim().toLowerCase();
    const st = this.status();
    return this.items().filter((l) => {
      const matchesQ =
        !term ||
        l.title.toLowerCase().includes(term) ||
        (l.content ?? '').toLowerCase().includes(term);
      const matchesS = !st || l.status === st;
      return matchesQ && matchesS;
    });
  });

  /** Cargar params y datos */
  ngOnInit() {
    this.route.paramMap.subscribe((pm) => {
      const c =
        pm.get('courseId') ??
        this.route.parent?.snapshot.paramMap.get('courseId') ??
        '';
      const s = pm.get('sectionId') ?? '';
      if (!c || !s) return;

      this.courseId.set(c);
      this.sectionId.set(s);
      this.reload();
    });
  }

  /** Navegación atrás */
  backToSections() {
    this.router.navigate(['/skool/cursos', this.courseId(), 'secciones']);
  }

  /** Cargar lecciones */
  reload() {
    const sId = this.sectionId();
    if (!sId) return;
    this.loading.set(true);
    this.svc.listBySection(sId).subscribe({
      next: (rows) => {
        rows.sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
        console.log('Lecciones cargadas:', rows);
        this.items.set(rows);
        this.dirtyOrder.set(false);
      },
      error: () => this.toast.error('Error cargando lecciones'),
      complete: () => this.loading.set(false),
    });
  }



  /** Crear / Editar */
  openCreate() {
    this.isEditing.set(false);
    this.editId.set(null);
    this.form.set({
      title: '',
      content: '',
      durationSec: 0,
      isPreview: false,
      status: 'draft',
    });
    this.resetVideoState();
    this.formAttachments.set([]);
    this.showModal.set(true);
  }

  openEdit(l: any) {
    this.isEditing.set(true);
    this.editId.set(l._id);
    this.form.set({
      title: l.title ?? '',
      content: l.content ?? '',
      durationSec: l.durationSec ?? 0,
      isPreview: !!l.isPreview,
      status: l.status ?? 'draft',
    });
    this.resetVideoState();
    this.videoMediaId.set(
      (l as any)?.videoMediaId?.url || (l as any)?.videoMediaId?.id || ''
    );
    this.videoKey.set((l as any)?.videoMediaId?.s3Key || '');
    this.formAttachments.set([...(l.attachments || [])]);
    this.showModal.set(true);
  }

  closeModal() {
    this.showModal.set(false);
  }

  /** Reset helpers de video */
  private resetVideoState() {
    this.videoFile.set(null);
    this.videoUploading.set(false);
    this.videoProgress.set(0);
    this.videoMediaId.set('');
    this.videoKey.set('');
  }

  /** Guardar (sube video si corresponde, luego crea/actualiza) */
  async saveForm() {
    const f = this.form();
    if (!f.title?.trim()) {
      this.toast.error('El título es obligatorio');
      return;
    }

    try {
      await this.uploadVideoIfNeeded();
    } catch {
      return;
    }

    const base: any = {
      ...f,
      videoMediaId: this.videoMediaId() || undefined,
      // videoKey: this.videoKey() || undefined,
      attachments: !this.isEditing() ? this.formAttachments() : undefined, // acumula si es creación
    };

    if (this.isEditing() && this.editId()) {
      this.svc.update(this.editId()!, base).subscribe({
        next: () => {
          this.toast.success('Lección actualizada');
          this.closeModal();
          this.reload();
        },
        error: () => this.toast.error('No se pudo actualizar'),
      });
    } else {
      const body = {
        ...base,
        courseId: this.courseId(),
        sectionId: this.sectionId(),
      };
      this.svc.create(this.sectionId(), body).subscribe({
        next: () => {
          this.toast.success('Lección creada');
          this.closeModal();
          this.reload();
        },
        error: () => this.toast.error('No se pudo crear'),
      });
    }
  }

  /** Eliminar directa (no modal) */
  remove(id: string) {
    this.svc.remove(id).subscribe({
      next: () => {
        this.toast.success('Lección eliminada');
        this.reload();
      },
      error: () => this.toast.error('Error al eliminar'),
    });
  }

  /** Drag & Drop ordenar */
  drop(ev: CdkDragDrop<SkoolLesson[]>) {
    const arr = [...this.items()];
    moveItemInArray(arr, ev.previousIndex, ev.currentIndex);
    arr.forEach((l, i) => (l.sortIndex = i));
    this.items.set(arr);
    this.dirtyOrder.set(true);
  }

  saveOrder() {
    const ids = this.items().map((l) => l._id);
    this.savingOrder.set(true);
    this.svc.reorder(this.sectionId(), ids).subscribe({
      next: (rows) => {
        rows.sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0));
        this.items.set(rows);
        this.toast.success('Orden guardado');
        this.dirtyOrder.set(false);
      },
      error: () => this.toast.error('No se pudo guardar el orden'),
      complete: () => this.savingOrder.set(false),
    });
  }

  /** Selección de video */
  onPickVideo(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      this.toast.error('Selecciona un video');
      input.value = '';
      return;
    }
    const max = 1024 * 1024 * 500; // 500MB
    if (file.size > max) {
      this.toast.error('El video supera 500MB');
      input.value = '';
      return;
    }
    this.videoFile.set(file);
  }

  /** Subida (request-upload → PUT S3 → complete) */
  async uploadVideoIfNeeded(): Promise<void> {
    const file = this.videoFile();
    if (!file) return;

    this.videoUploading.set(true);
    this.videoProgress.set(0);

    try {
      const presign: any = await this.media
        .requestFileUpload(file, { scope: 'lesson' })
        .toPromise();
      const res = await fetch(presign.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': presign.contentType },
        body: file,
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`S3 upload failed: ${res.status} ${txt}`);
      }
      const done: any = await this.media.complete(presign.key).toPromise();
      this.videoMediaId.set(done.mediaId);
      this.videoKey.set(done.key);
      this.toast.success('Video subido correctamente');
    } catch (err) {
      this.toast.error('No se pudo subir el video');
      throw err;
    } finally {
      this.videoUploading.set(false);
      this.videoProgress.set(0);
    }
  }

  /** Quitar video ya asociado */
  clearVideo() {
    this.videoFile.set(null);
    this.videoMediaId.set('');
    this.videoKey.set('');
  }

  // ===== Expand/collapse =====
  expandedId = signal<string | null>(null);
  isExpanded(l: SkoolLesson) {
    return this.expandedId() === l._id;
  }

  toggleExpand(l: SkoolLesson) {
    const openingSame = this.expandedId() === l._id;

    // si se va a cerrar, destruye hls
    if (this.expandedId() && openingSame && this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
    }
    // abrir/cerrar
    this.expandedId.set(openingSame ? null : l._id);

    // si abrimos una nueva, limpieza por si acaso
    if (!openingSame && this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
    }

    // reset progreso al abrir otra lección
    if (!openingSame) {
      this.durationSec.set(0);
      this.progressSec.set(0);
      this.maxReachedSec.set(0);
      this.isCompleted.set(false);
    }
  }

  lessonVideoUrl(l: any): string {
    // soporta { videoMediaId: { url } } o string con url directa
    return (
      l?.videoMediaId?.url ||
      (typeof l?.videoMediaId === 'string' ? l.videoMediaId : '') ||
      ''
    );
  }
  trackById(_: number, item: SkoolLesson) {
    return item._id;
  }

  /** Markdown → HTML sencillo (opcional, para vistas futuras) */
  markdownToHtml(md: string): string {
    if (!md) return '';
    let html = md;
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
    html = html.replace(/\*\*(.*?)\*\*/gim, '<b>$1</b>');
    html = html.replace(/\*(.*?)\*/gim, '<i>$1</i>');
    html = html.replace(/`(.*?)`/gim, '<code>$1</code>');
    html = html.replace(/\n$/gim, '<br />');
    return html.trim();
  }

  // ===== Progreso de video =====
  private COMPLETE_THRESHOLD = 0.9;
  durationSec = signal(0);
  progressSec = signal(0);
  maxReachedSec = signal(0);
  isCompleted = signal(false);

  watchedPct = computed(() =>
    this.durationSec()
      ? Math.min(
          100,
          Math.round((this.progressSec() / this.durationSec()) * 100)
        )
      : 0
  );

  thresholdReached = computed(
    () =>
      this.durationSec() > 0 &&
      this.progressSec() >= this.durationSec() * this.COMPLETE_THRESHOLD
  );

  onLoadedMeta(player: HTMLVideoElement) {
    this.durationSec.set(Math.floor(player.duration || 0));
  }
  onTimeUpdate(player: HTMLVideoElement, l: SkoolLesson) {
    const t = player.currentTime || 0;
    const d = player.duration || this.durationSec();
    this.durationSec.set(Math.floor(d));
    this.progressSec.set(Math.floor(t));
    if (t > this.maxReachedSec()) this.maxReachedSec.set(t);

    if (!this.isCompleted() && this.thresholdReached()) {
      this.isCompleted.set(true);
      this.saveProgress(l, { sec: Math.floor(t), completed: true });
    } else {
      this.debouncedSaveProgress(l, Math.floor(t));
    }
  }
  onSeeking(player: HTMLVideoElement) {
    const allowed = this.maxReachedSec() + 2;
    if (player.currentTime > allowed && !this.isCompleted()) {
      player.currentTime = allowed;
    }
  }
  onEnded(l: SkoolLesson) {
    this.isCompleted.set(true);
    this.progressSec.set(this.durationSec());
    this.saveProgress(l, { sec: this.durationSec(), completed: true });
  }

  changePlaybackRate(player: HTMLVideoElement, e: Event) {
    const rate = parseFloat((e.target as HTMLSelectElement).value);
    player.playbackRate = isNaN(rate) ? 1 : rate;
  }

  private debouncedTimer?: any;
  private debouncedSaveProgress(l: SkoolLesson, sec: number) {
    if (this.debouncedTimer) clearTimeout(this.debouncedTimer);
    this.debouncedTimer = setTimeout(
      () => this.saveProgress(l, { sec, completed: this.isCompleted() }),
      3000
    );
  }
  private saveProgress(
    l: SkoolLesson,
    body: { sec: number; completed: boolean }
  ) {
    if (!l?._id || !this.durationSec()) return;
    // this.svc.saveProgress(l._id, body).subscribe();
  }
  markCompleted(l: SkoolLesson) {
    this.isCompleted.set(true);
    this.saveProgress(l, { sec: this.progressSec(), completed: true });
  }

  // ===== Menú Acciones =====
  openActionId = signal<string | null>(null);
  toggleAction(l: SkoolLesson) {
    this.openActionId.set(this.openActionId() === l._id ? null : l._id);
  }
  closeAction() {
    this.openActionId.set(null);
  }

  // Cerrar menú con click fuera
  @HostListener('document:click', ['$event'])
  onDocClick(ev: MouseEvent) {
    const target = ev.target as HTMLElement;
    if (!this.elRef.nativeElement.contains(target)) {
      this.closeAction();
    }
  }
  // Cerrar menú con ESC
  @HostListener('document:keydown.escape')
  onEsc() {
    this.closeAction();
  }

  duplicate(l: SkoolLesson) {
    const body: any = {
      courseId: l.courseId,
      sectionId: l.sectionId,
      title: `${l.title} (copia)`,
      content: l.content || '',
      durationSec: l.durationSec || 0,
      isPreview: !!l.isPreview,
      status: l.status || 'draft',
    };
    this.svc.create(this.sectionId(), body).subscribe({
      next: () => {
        this.toast.success('Lección duplicada');
        this.closeAction();
        this.reload();
      },
      error: () => this.toast.error('No se pudo duplicar la lección'),
    });
  }

  togglePreview(l: SkoolLesson) {
    const next = !l.isPreview;
    this.svc.update(l._id, { isPreview: next }).subscribe({
      next: () => {
        const arr = this.items().map((it) =>
          it._id === l._id ? { ...it, isPreview: next } : it
        );
        this.items.set(arr);
        this.toast.success(
          next ? 'Marcada como preview' : 'Preview desactivado'
        );
        this.closeAction();
      },
      error: () => this.toast.error('No se pudo cambiar el estado de preview'),
    });
  }

  // ===== Confirmar eliminar =====
  confirming = signal(false);
  confirmItem = signal<SkoolLesson | null>(null);

  confirmRemove(l: SkoolLesson) {
    this.closeAction();
    this.confirmItem.set(l);
    this.confirming.set(true);
  }
  cancelConfirm() {
    this.confirming.set(false);
    this.confirmItem.set(null);
  }
  confirmDelete() {
    const id = this.confirmItem()?._id;
    if (!id) return;
    this.confirming.set(false);
    this.svc.remove(id).subscribe({
      next: () => {
        this.toast.success('Lección eliminada');
        this.reload();
      },
      error: () => this.toast.error('Error al eliminar'),
    });
  }

  // ====== HLS ======
  private hlsInstance: Hls | null = null;
  hlsUrl(l: any): string | '' {
    return l?.videoMediaId?.hlsUrl || '';
  }
  setupHls(player: HTMLVideoElement, l: any): '' {
    const manifest = this.hlsUrl(l);
    if (!manifest) return '';

    // Safari: HLS nativo
    if (player.canPlayType('application/vnd.apple.mpegurl')) {
      if (player.src !== manifest) player.src = manifest;
      return '';
    }
    // Evitar reinicializar
    if (this.hlsInstance) return '';

    if (Hls.isSupported()) {
      this.hlsInstance = new Hls({ enableWorker: true });
      this.hlsInstance.loadSource(manifest);
      this.hlsInstance.attachMedia(player);
      this.hlsInstance.on(Hls.Events.ERROR, (_ev, data) => {
        console.error('HLS error', data);
        if (data?.fatal) {
          this.hlsInstance?.destroy();
          this.hlsInstance = null;
          const mp4 = this.lessonVideoUrl(l);
          if (mp4) player.src = mp4;
        }
      });
    } else {
      const mp4 = this.lessonVideoUrl(l);
      if (mp4) player.src = mp4;
    }
    return '';
  }

  ngOnDestroy() {
    if (this.hlsInstance) {
      this.hlsInstance.destroy();
      this.hlsInstance = null;
    }
  }

  // === Helpers de archivos / presentación ===
  private extOf(nameOrKey: string = ''): string {
    const s = (nameOrKey || '').toLowerCase();
    const m = s.match(/\.([a-z0-9]+)(?:\?|#|$)/i);
    return m?.[1] || '';
  }
  public niceSize(bytes?: number): string {
    const b = bytes ?? 0;
    if (b < 1024) return `${b} B`;
    const kb = b / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    if (mb < 1024) return `${mb.toFixed(1)} MB`;
    const gb = mb / 1024;
    return `${gb.toFixed(1)} GB`;
  }
  isImage(a: any): boolean {
    const mt = (a?.mimeType || '').toLowerCase();
    const ext = this.extOf(
      a?.filename || a?.originalName || a?.s3Key || a?.url
    );
    return (
      mt.startsWith('image/') ||
      ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg'].includes(ext)
    );
  }
  fileKind(
    a: any
  ):
    | 'pdf'
    | 'excel'
    | 'word'
    | 'ppt'
    | 'csv'
    | 'txt'
    | 'zip'
    | 'code'
    | 'image'
    | 'video'
    | 'audio'
    | 'other' {
    const mt = (a?.mimeType || '').toLowerCase();
    const ext = this.extOf(
      a?.filename || a?.originalName || a?.s3Key || a?.url
    );
    if (this.isImage(a)) return 'image';
    if (mt.startsWith('video/')) return 'video';
    if (mt.startsWith('audio/')) return 'audio';
    if (ext === 'pdf' || mt === 'application/pdf') return 'pdf';
    if (['xlsx', 'xls'].includes(ext)) return 'excel';
    if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) return 'word';
    if (['ppt', 'pptx'].includes(ext)) return 'ppt';
    if (ext === 'csv') return 'csv';
    if (ext === 'txt') return 'txt';
    if (['zip', 'rar', '7z', 'gz', 'tar'].includes(ext)) return 'zip';
    if (
      [
        'json',
        'js',
        'ts',
        'java',
        'py',
        'cs',
        'go',
        'rb',
        'php',
        'html',
        'css',
        'sql',
        'xml',
        'yml',
        'yaml',
        'sh',
      ].includes(ext)
    )
      return 'code';
    return 'other';
  }
  fileIcon(a: any): string {
    switch (this.fileKind(a)) {
      case 'image':
        return '🖼️';
      case 'video':
        return '🎬';
      case 'audio':
        return '🎵';
      case 'pdf':
        return '📕';
      case 'excel':
        return '🧮';
      case 'word':
        return '📝';
      case 'ppt':
        return '📊';
      case 'csv':
        return '📄';
      case 'txt':
        return '📄';
      case 'zip':
        return '🗜️';
      case 'code':
        return '💻';
      default:
        return '📎';
    }
  }
  fileLabel(a: any): string {
    const kind = this.fileKind(a);
    switch (kind) {
      case 'image':
        return 'Imagen';
      case 'video':
        return 'Video';
      case 'audio':
        return 'Audio';
      case 'pdf':
        return 'PDF';
      case 'excel':
        return 'Excel';
      case 'word':
        return 'Word';
      case 'ppt':
        return 'PowerPoint';
      case 'csv':
        return 'CSV';
      case 'txt':
        return 'Texto';
      case 'zip':
        return 'Comprimido';
      case 'code':
        return 'Código';
      default:
        return 'Archivo';
    }
  }
  displayName(a: any): string {
    return a?.originalName || a?.filename || a?.s3Key || a?.url || 'archivo';
  }

  // === Adjuntos (handlers) ===
  async onPickDocs(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (!files.length) return;

    try {
      this.docsUploading.set(true);
      this.docsProgress.set(0);

      let uploaded = 0;
      for (const f of files) {
        const presign: any = await this.media
          .requestFileUpload(f, { scope: 'lesson' })
          .toPromise();
        const res = await fetch(presign.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': presign.contentType },
          body: f,
        });
        if (!res.ok) throw new Error('Upload failed');
        const done: any = await this.media.complete(presign.key).toPromise();

        if (this.isEditing() && this.editId()) {
          const updated: any = await this.svc
            .addAttachment(this.editId()!, done.mediaId)
            .toPromise();
          this.formAttachments.set([...(updated.attachments || [])]);
        } else {
          this.formAttachments.set([...this.formAttachments(), { ...done }]);
        }

        uploaded++;
        this.docsProgress.set(Math.round((uploaded / files.length) * 100));
      }
      this.toast.success('Adjuntos subidos');
    } catch (e) {
      this.toast.error('No se pudieron subir adjuntos');
    } finally {
      this.docsUploading.set(false);
      this.docsProgress.set(0);
      (ev.target as HTMLInputElement).value = '';
    }
  }

  removeFormAttachment(a: any) {
    this.formAttachments.set(
      this.formAttachments().filter(
        (x) => (x.mediaId || x._id) !== (a.mediaId || a._id)
      )
    );
  }

  deleteAttachment(l: any, a: any) {
    const mediaId = a._id || a.mediaId;
    if (!mediaId) return;
    this.svc.removeAttachment(l._id, mediaId).subscribe({
      next: (updated: any) => {
        const list = this.items().map((it) =>
          it._id === l._id
            ? { ...it, attachments: updated.attachments || [] }
            : it
        );
        this.items.set(list);
        if (this.isEditing() && this.editId() === l._id) {
          this.formAttachments.set([...(updated.attachments || [])]);
        }
        this.toast.success('Adjunto eliminado');
      },
      error: () => this.toast.error('No se pudo eliminar el adjunto'),
    });
  }

  // === Visor de adjuntos ===
  previewOpen = signal(false);
  previewItem = signal<any | null>(null);

  openPreview(a: any) {
    if (!a) return;
    this.previewItem.set(a);
    this.previewOpen.set(true);
  }
  closePreview() {
    this.previewOpen.set(false);
    this.previewItem.set(null);
  }

  // Teclado: ESC para cerrar el visor
  @HostListener('document:keydown.escape')
  onEscGlobal() {
    if (this.previewOpen()) this.closePreview();
    this.closeAction();
  }

  agregarQuiz(l:any) {
    this.toast.info('Próximamente podrás agregar quizzes a las lecciones.');
    this.router.navigate(['/skool/cursos', this.courseId(), 'secciones', this.sectionId(), 'lecciones',l._id, 'quiz'], {
      queryParams: { lessonId: this.editId() }
    });
  }
}
