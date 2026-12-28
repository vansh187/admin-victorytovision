import type { UseQueryResult } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, FileX2, Lock, Maximize2, RefreshCw, RotateCw, TriangleAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/api/errors';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { isApiCode, useCustomerDocuments, useDocumentFiles, useObjectUrl } from '@/hooks/useCustomerProfile';
import { cn } from '@/lib/cn';
import { formatActivityTime, formatDate } from '@/lib/format';
import type { CustomerDocument } from '@/types/customer';
import { DOCUMENT_ORDER, documentLabel, formatBytes, reviewLabel } from '../labels';
import styles from './Profile.module.css';

type FileQuery = UseQueryResult<Blob, unknown>;

function fileError(error: unknown): string {
  if (isApiCode(error, 'DOCUMENT_STORAGE_UNAVAILABLE')) return 'Document storage is not responding. Try again in a moment.';
  if (isApiCode(error, 'DOCUMENT_NOT_FOUND')) return 'This document was replaced. Reloading the list…';
  if (isApiCode(error, 'UNSUPPORTED_FILE_TYPE')) return 'This file type cannot be shown here.';
  return getErrorMessage(error);
}

const isPdf = (blob: Blob | undefined, doc: CustomerDocument) => (blob?.type ?? doc.fileType) === 'application/pdf';

function Thumb({ doc, file, onOpen }: { doc: CustomerDocument; file: FileQuery; onOpen: () => void }) {
  const url = useObjectUrl(isPdf(file.data, doc) ? undefined : file.data);
  const label = documentLabel(String(doc.category));

  if (file.isPending) {
    return (
      <div className={styles.thumb} aria-label={`Loading ${label}`}>
        <span className="skeleton" />
      </div>
    );
  }
  if (file.isError) {
    return (
      <div className={styles.thumb}>
        <div className={styles.thumbError} role="alert">
          <TriangleAlert size={20} aria-hidden="true" />
          <span>{fileError(file.error)}</span>
          {!isApiCode(file.error, 'DOCUMENT_NOT_FOUND', 'UNSUPPORTED_FILE_TYPE') && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => file.refetch()} disabled={file.isFetching}>
              <RefreshCw size={13} className={file.isFetching ? 'spin' : undefined} /> Retry
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <button type="button" className={styles.thumb} onClick={onOpen} aria-label={`Open ${label} full size`} title="Click to enlarge">
      {isPdf(file.data, doc) ? (
        <span className={styles.pdf}>
          <FileText size={34} aria-hidden="true" />
          PDF · {formatBytes(doc.sizeBytes)}
        </span>
      ) : (
        url && <img src={url} alt={label} />
      )}
      <span className={styles.enlarge} aria-hidden="true">
        <Maximize2 size={14} /> Click to enlarge
      </span>
    </button>
  );
}

function DocumentCard({ doc, file, onOpen }: { doc: CustomerDocument; file: FileQuery; onOpen: () => void }) {
  const review = reviewLabel(doc.reviewStatus);
  const label = documentLabel(String(doc.category));
  return (
    <article className={styles.doc}>
      <Thumb doc={doc} file={file} onOpen={onOpen} />
      <div className={styles.docBody}>
        <div className={styles.docTitle}>
          <strong>{label}</strong>
          <Badge tone={review.tone}>{review.label}</Badge>
        </div>
        <span className={styles.docMeta}>
          {doc.version > 1 ? `Version ${doc.version} · ` : ''}
          {formatBytes(doc.sizeBytes)} · Uploaded {formatDate(doc.uploadedAt)}
        </span>
        {doc.rejectionReason && <span className={styles.reason}>{doc.rejectionReason}</span>}
        <button type="button" className={cn('btn btn-secondary btn-sm', styles.viewBtn)} onClick={onOpen} disabled={!file.isSuccess}>
          <Maximize2 size={14} /> View full size
        </button>
      </div>
    </article>
  );
}

function MissingCard({ category }: { category: string }) {
  return (
    <article className={cn(styles.doc, styles.missing)}>
      <div className={styles.thumb}>
        <span className={styles.pdf} style={{ color: 'var(--muted-2)' }}>
          <FileX2 size={30} aria-hidden="true" />
          Not uploaded
        </span>
      </div>
      <div className={styles.docBody}>
        <div className={styles.docTitle}>
          <strong>{documentLabel(category)}</strong>
          <Badge tone="gray">Missing</Badge>
        </div>
        <span className={styles.docMeta}>The customer has not uploaded this yet.</span>
      </div>
    </article>
  );
}

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 12;

/**
 * An image that fits the viewer by default and can be zoomed (buttons, + / - keys, Ctrl + scroll,
 * double-click), rotated (R), and dragged to pan when it is larger than the viewer.
 */
function ZoomableImage({
  url,
  label,
  rotation,
  zoom,
  onZoom,
  onFit,
}: {
  url: string;
  label: string;
  rotation: number;
  zoom: number | 'fit';
  onZoom: (z: number | 'fit', fit: number) => void;
  onFit: (fit: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const turned = rotation % 180 !== 0;
  const rw = turned ? natural.h : natural.w;
  const rh = turned ? natural.w : natural.h;
  const fit = rw && rh && size.w && size.h ? Math.min((size.w - 32) / rw, (size.h - 32) / rh) : 1;
  const scale = zoom === 'fit' ? fit : zoom;
  const big = rw * scale > size.w || rh * scale > size.h;
  useEffect(() => onFit(fit), [fit, onFit]);

  return (
    <div
      ref={box}
      className={cn(styles.zoomBox, big && styles.pannable)}
      onWheel={(e) => {
        if (!e.ctrlKey && !e.metaKey) return;
        e.preventDefault();
        onZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15))), fit);
      }}
      onPointerDown={(e) => {
        const el = box.current;
        if (!big || !el) return;
        drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
        el.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const el = box.current;
        if (!drag.current || !el) return;
        el.scrollLeft = drag.current.left - (e.clientX - drag.current.x);
        el.scrollTop = drag.current.top - (e.clientY - drag.current.y);
      }}
      onPointerUp={() => (drag.current = null)}
      onDoubleClick={() => onZoom(zoom === 'fit' ? Math.max(fit * 2, 1) : 'fit', fit)}
    >
      <div className={styles.zoomStage} style={{ width: Math.max(rw * scale, 1), height: Math.max(rh * scale, 1) }}>
        <img
          src={url}
          alt={label}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          style={{ width: natural.w * scale || undefined, height: natural.h * scale || undefined, transform: `translate(-50%, -50%) rotate(${rotation}deg)` }}
        />
      </div>
    </div>
  );
}

/** Full-size view of a document already loaded for its card (no second request). */
function Viewer({ docs, files, index, onIndex, onClose }: { docs: CustomerDocument[]; files: FileQuery[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const doc = docs[index]!;
  const file = files[index]!;
  const url = useObjectUrl(file.data);
  const label = documentLabel(String(doc.category));
  const pdf = isPdf(file.data, doc);
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [rotation, setRotation] = useState(0);
  const fitRef = useRef(1);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    // No close() on cleanup: in development React runs this effect's cleanup once right after mount,
    // and close() would fire the dialog's close event, calling onClose and shutting the viewer at once.
    // Unmounting removes the <dialog> from the page, which already takes it off screen.
  }, []);
  // Each document opens fitted and upright.
  useEffect(() => {
    setZoom('fit');
    setRotation(0);
  }, [index]);

  const go = (step: number) => {
    const next = index + step;
    if (next >= 0 && next < docs.length) onIndex(next);
  };
  const current = zoom === 'fit' ? fitRef.current : zoom;
  // Read the fit scale at click time: it is only known once the image has loaded.
  const zoomBy = (dir: 1 | -1) => {
    const from = zoom === 'fit' ? fitRef.current : zoom;
    setZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, dir > 0 ? from * 1.25 : from / 1.25)));
  };
  const onZoom = useCallback((z: number | 'fit', fit: number) => {
    fitRef.current = fit;
    setZoom(z);
  }, []);
  const onFit = useCallback((fit: number) => {
    fitRef.current = fit;
  }, []);
  const rotate = () => setRotation((r) => (r + 90) % 360);

  return (
    <dialog
      ref={ref}
      className={styles.viewer}
      aria-label={label}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(-1);
        else if (e.key === 'ArrowRight') go(1);
        else if (!pdf && (e.key === '+' || e.key === '=')) zoomBy(1);
        else if (!pdf && e.key === '-') zoomBy(-1);
        else if (!pdf && e.key === '0') setZoom('fit');
        else if (!pdf && (e.key === 'r' || e.key === 'R')) rotate();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <header className={styles.viewerHead}>
        <div className={styles.viewerTitle}>
          <h2>{label}</h2>
          <p>
            {reviewLabel(doc.reviewStatus).label} · {doc.version > 1 ? `Version ${doc.version} · ` : ''}
            {formatBytes(doc.sizeBytes)} · Uploaded {formatActivityTime(doc.uploadedAt)}
          </p>
        </div>
        <div className={styles.viewerActions}>
          {!pdf && url && (
            <div className={styles.zoomTools} role="group" aria-label="Zoom">
              <button type="button" className={styles.iconBtn} onClick={() => zoomBy(-1)} aria-label="Zoom out" title="Zoom out (−)">
                <ZoomOut size={17} />
              </button>
              <button type="button" className={styles.zoomLabel} onClick={() => setZoom('fit')} title="Fit to screen (0)">
                {zoom === 'fit' ? 'Fit' : `${Math.round(current * 100)}%`}
              </button>
              <button type="button" className={styles.iconBtn} onClick={() => zoomBy(1)} aria-label="Zoom in" title="Zoom in (+)">
                <ZoomIn size={17} />
              </button>
              <button type="button" className={styles.iconBtn} onClick={rotate} aria-label="Rotate" title="Rotate (R)">
                <RotateCw size={16} />
              </button>
            </div>
          )}
          <button type="button" className={styles.iconBtn} onClick={() => go(-1)} disabled={index === 0} aria-label="Previous document">
            <ChevronLeft size={18} />
          </button>
          <span className={cn(styles.small, 'tabular')}>
            {index + 1} / {docs.length}
          </span>
          <button type="button" className={styles.iconBtn} onClick={() => go(1)} disabled={index === docs.length - 1} aria-label="Next document">
            <ChevronRight size={18} />
          </button>
          {url && (
            <a className={styles.iconBtn} href={url} target="_blank" rel="noopener noreferrer" aria-label="Open in a new tab" title="Open in a new tab">
              <ExternalLink size={16} />
            </a>
          )}
          <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Close" autoFocus>
            <X size={18} />
          </button>
        </div>
      </header>
      <div className={styles.viewerBody}>
        {file.isPending ? (
          <div className={styles.viewerState}>
            <RefreshCw size={22} className="spin" /> Loading…
          </div>
        ) : file.isError ? (
          <div className={styles.viewerState} role="alert">
            <TriangleAlert size={22} />
            {fileError(file.error)}
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => file.refetch()}>
              Retry
            </button>
          </div>
        ) : url ? (
          pdf ? (
            <iframe src={url} title={label} />
          ) : (
            <ZoomableImage key={url} url={url} label={label} rotation={rotation} zoom={zoom} onZoom={onZoom} onFit={onFit} />
          )
        ) : null}
      </div>
      {!pdf && url && <p className={styles.viewerHint}>Ctrl + scroll or double-click to zoom · drag to move · R to rotate</p>}
    </dialog>
  );
}

interface GalleryProps {
  documents: CustomerDocument[];
  missing: string[];
  /** A file answered 404 DOCUMENT_NOT_FOUND: reload the document details (called once per document version). */
  onStale: () => void;
  /** A file answered 403 KYC_ROLE_REQUIRED. */
  onForbidden?: () => void;
  /** Two large cards per row instead of four (KYC review, where reviewers read the documents closely). */
  large?: boolean;
}

/**
 * Document cards (all files fetched in parallel) with a full-size viewer. Used by the customer
 * profile and the KYC review screen.
 */
export function DocumentGallery({ documents: docs, missing: missingList, onStale, onForbidden, large = false }: GalleryProps) {
  const files = useDocumentFiles(docs);
  const [open, setOpen] = useState<number | null>(null);

  const forbidden = files.some((f) => isApiCode(f.error, 'KYC_ROLE_REQUIRED'));
  useEffect(() => {
    if (forbidden) onForbidden?.();
  }, [forbidden, onForbidden]);

  const reloaded = useRef(new Set<string>());
  const stale = docs.find((d, i) => isApiCode(files[i]?.error, 'DOCUMENT_NOT_FOUND') && !reloaded.current.has(`${d.documentId}:${d.version}`));
  const onStaleRef = useRef(onStale);
  onStaleRef.current = onStale;
  useEffect(() => {
    if (!stale) return;
    reloaded.current.add(`${stale.documentId}:${stale.version}`);
    onStaleRef.current();
  }, [stale]);

  // Fixed order (Aadhaar front, back, PAN, income proof), then anything new the API adds.
  const categories = [...DOCUMENT_ORDER, ...docs.map((d) => String(d.category)).filter((c) => !DOCUMENT_ORDER.includes(c))];
  const missing = new Set(missingList.map(String));
  const extraMissing = [...missing].filter((c) => !categories.includes(c));

  return (
    <>
      <p className={styles.docNote}>
        <Lock size={13} aria-hidden="true" /> Opening a document is recorded in the access log.
        {missing.size > 0 && ` ${missing.size} required document${missing.size > 1 ? 's' : ''} missing.`}
      </p>
      <div className={cn(styles.docs, large && styles.docsLarge)}>
        {[...categories, ...extraMissing].map((category) => {
          const i = docs.findIndex((d) => String(d.category) === category);
          if (i >= 0) return <DocumentCard key={docs[i]!.documentId} doc={docs[i]!} file={files[i]!} onOpen={() => setOpen(i)} />;
          return missing.has(category) || DOCUMENT_ORDER.includes(category) ? <MissingCard key={category} category={category} /> : null;
        })}
      </div>
      {open !== null && docs[open] && files[open] && <Viewer docs={docs} files={files} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}

export function DocumentGallerySkeleton() {
  return (
    <div className={styles.docs} aria-busy="true">
      {DOCUMENT_ORDER.map((c) => (
        <div key={c} className={styles.doc}>
          <div className={styles.thumb}>
            <span className="skeleton" />
          </div>
          <div className={styles.docBody}>
            <span className="skeleton" style={{ height: 14, width: '60%' }} />
            <span className="skeleton" style={{ height: 11, width: '80%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Customer profile tab: GET /admin/customers/{customer}/documents, then the gallery. */
export function DocumentsTab({ customer, onForbidden }: { customer: string; onForbidden: () => void }) {
  const list = useCustomerDocuments(customer, true);
  const forbidden = isApiCode(list.error, 'KYC_ROLE_REQUIRED');
  useEffect(() => {
    if (forbidden) onForbidden();
  }, [forbidden, onForbidden]);
  const refetch = list.refetch;
  const onStale = useCallback(() => void refetch(), [refetch]);

  if (forbidden) return null;
  if (list.isPending) return <DocumentGallerySkeleton />;
  if (list.isError && !list.data) {
    return (
      <Card>
        <ErrorState title="Couldn't load documents" message={getErrorMessage(list.error)} onRetry={() => list.refetch()} retrying={list.isFetching} />
      </Card>
    );
  }
  return <DocumentGallery documents={list.data?.documents ?? []} missing={list.data?.missing ?? []} onStale={onStale} onForbidden={onForbidden} />;
}
