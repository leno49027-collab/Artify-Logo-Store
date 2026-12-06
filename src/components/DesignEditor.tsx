import { useCallback, useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from 'react';
import {
  Type as TypeIcon,
  Image as ImageIcon,
  Shapes,
  Undo2,
  Redo2,
  Trash2,
  Copy,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Download,
  X,
  Upload,
  Lock,
  CreditCard,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import type { AiQuota, AuthUser, EditorSeedTemplate, PageRoute } from '../types';
import {
  exportCanvasAsFormat,
  sanitizeFilenameBase,
  triggerBlobDownload,
  type ExportFormat,
} from '../utils/exportImage';
import { escapeXml } from '../utils/logoTemplates';

export type ShapeKind = 'circle' | 'rect' | 'rounded-rect' | 'triangle' | 'star' | 'diamond' | 'line';

export type EditorLayer =
  | {
      id: string;
      kind: 'text';
      name: string;
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      opacity: number;
      visible: boolean;
      text: string;
      fontFamily: string;
      fontSize: number;
      fontWeight: '400' | '600' | '700';
      fontStyle: 'normal' | 'italic';
      color: string;
      align: 'left' | 'center' | 'right';
    }
  | {
      id: string;
      kind: 'shape';
      name: string;
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      opacity: number;
      visible: boolean;
      shape: ShapeKind;
      fill: string;
      stroke: string;
      strokeWidth: number;
    }
  | {
      id: string;
      kind: 'image';
      name: string;
      x: number;
      y: number;
      width: number;
      height: number;
      rotation: number;
      opacity: number;
      visible: boolean;
      src: string;
    };

export interface BackgroundConfig {
  mode: 'solid' | 'gradient' | 'transparent';
  color1: string;
  color2: string;
}

interface EditorState {
  layers: EditorLayer[];
  background: BackgroundConfig;
}

const FONT_OPTIONS = [
  'Outfit',
  'Plus Jakarta Sans',
  'Playfair Display',
  'Montserrat',
  'Space Grotesk',
  'JetBrains Mono',
  'Georgia',
  'Courier New',
];

const QUICK_COLORS = [
  '#0F172A',
  '#1D4ED8',
  '#047857',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#FFFFFF',
  '#F8FAFC',
];

const STAGE_SIZE = 720;

interface DesignEditorProps {
  initialImageUrl?: string | null;
  initialTitle?: string | null;
  templateContext?: EditorSeedTemplate | null;
  authToken?: string | null;
  quota?: AiQuota;
  onQuotaOrUserUpdated?: (quota: AiQuota, user?: AuthUser | null) => void;
  onPurchaseEditCredits?: (count: number) => void;
  onBuyProduct?: (productId: number) => void;
  onNavigate?: (route: PageRoute) => void;
}

function makeInitialState(initialImageUrl?: string | null, initialTitle?: string | null): EditorState {
  const layers: EditorLayer[] = [];
  if (initialImageUrl) {
    layers.push({
      id: 'layer-img-init',
      kind: 'image',
      name: initialTitle || 'Template Artwork',
      x: 120,
      y: 45,
      width: 480,
      height: 460,
      rotation: 0,
      opacity: 1,
      visible: true,
      src: initialImageUrl,
    });
  } else {
    layers.push({
      id: 'layer-shape-init',
      kind: 'shape',
      name: 'Crest Circle',
      x: 240,
      y: 130,
      width: 240,
      height: 240,
      rotation: 0,
      opacity: 1,
      visible: true,
      shape: 'circle',
      fill: '#1D4ED8',
      stroke: '#0F172A',
      strokeWidth: 0,
    });
  }

  layers.push({
    id: 'layer-text-init',
    kind: 'text',
    name: 'Brand Name',
    x: 80,
    y: initialImageUrl ? 525 : 410,
    width: 560,
    height: 68,
    rotation: 0,
    opacity: 1,
    visible: true,
    text: initialTitle ? initialTitle.toUpperCase().slice(0, 28) : 'YOUR BRAND NAME',
    fontFamily: 'Outfit',
    fontSize: 42,
    fontWeight: '700',
    fontStyle: 'normal',
    color: '#0F172A',
    align: 'center',
  });

  layers.push({
    id: 'layer-tagline-init',
    kind: 'text',
    name: 'Brand Tagline',
    x: 100,
    y: initialImageUrl ? 600 : 482,
    width: 520,
    height: 42,
    rotation: 0,
    opacity: 1,
    visible: true,
    text: 'EST. 2026 · CREATIVE STUDIO',
    fontFamily: 'Plus Jakarta Sans',
    fontSize: 20,
    fontWeight: '600',
    fontStyle: 'normal',
    color: '#475569',
    align: 'center',
  });

  return {
    layers,
    background: { mode: 'solid', color1: '#FFFFFF', color2: '#EFF6FF' },
  };
}

export function DesignEditor({
  initialImageUrl,
  initialTitle,
  templateContext,
  authToken,
  quota,
  onQuotaOrUserUpdated,
  onPurchaseEditCredits,
  onBuyProduct,
  onNavigate,
}: DesignEditorProps) {
  const [history, setHistory] = useState<EditorState[]>(() => [
    makeInitialState(initialImageUrl, initialTitle),
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>('layer-text-init');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [exportName, setExportName] = useState(initialTitle || 'artify-custom-design');
  const [error, setError] = useState<string | null>(null);
  const [unlockNotice, setUnlockNotice] = useState<string | null>(null);
  const [requiresEditPayment, setRequiresEditPayment] = useState(false);
  const [unlockedSessionKey, setUnlockedSessionKey] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const dragRef = useRef<{
    layerId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const current = history[historyIdx];
  const selectedLayer = current.layers.find((l) => l.id === selectedId) || null;
  const brandLayer = current.layers.find(
    (l): l is Extract<EditorLayer, { kind: 'text' }> => l.kind === 'text' && l.id === 'layer-text-init'
  );
  const taglineLayer = current.layers.find(
    (l): l is Extract<EditorLayer, { kind: 'text' }> => l.kind === 'text' && l.id === 'layer-tagline-init'
  );

  const isCatalogTemplate = Boolean(templateContext?.productId);
  const templateCanExportByCatalogTier = Boolean(
    !isCatalogTemplate || templateContext?.isFree || templateContext?.isUnlocked
  );
  const currentSessionKey = templateContext?.productId
    ? `tpl-${templateContext.productId}-${templateContext.url}`
    : null;
  const isTemplateSessionUnlocked = Boolean(
    currentSessionKey && unlockedSessionKey === currentSessionKey
  );

  // Load new initial image if passed from AI Studio / Product view
  useEffect(() => {
    if (!initialImageUrl) return;
    const next = makeInitialState(initialImageUrl, initialTitle);
    setHistory([next]);
    setHistoryIdx(0);
    setSelectedId('layer-text-init');
    setExportName(initialTitle || 'artify-custom-design');
    setError(null);
    setUnlockNotice(null);
    setRequiresEditPayment(false);
  }, [initialImageUrl, initialTitle, templateContext?.productId]);

  const commitState = useCallback(
    (nextState: EditorState) => {
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, nextState].slice(-40);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const updateSelectedLayer = (patch: Partial<EditorLayer>, recordHistory = true) => {
    if (!selectedId) return;
    const nextLayers = current.layers.map((l) =>
      l.id === selectedId ? ({ ...l, ...patch } as EditorLayer) : l
    );
    const nextState = { ...current, layers: nextLayers };
    if (recordHistory) {
      commitState(nextState);
    } else {
      setHistory((prev) => prev.map((s, idx) => (idx === historyIdx ? nextState : s)));
    }
  };

  const updateQuickTextLayer = (
    targetId: 'layer-text-init' | 'layer-tagline-init',
    patch: Partial<Extract<EditorLayer, { kind: 'text' }>>
  ) => {
    const exists = current.layers.some((l) => l.id === targetId);
    let nextLayers: EditorLayer[];
    if (exists) {
      nextLayers = current.layers.map((l) =>
        l.id === targetId && l.kind === 'text' ? ({ ...l, ...patch } as EditorLayer) : l
      );
    } else {
      const isTitle = targetId === 'layer-text-init';
      const created: EditorLayer = {
        id: targetId,
        kind: 'text',
        name: isTitle ? 'Brand Name' : 'Brand Tagline',
        x: isTitle ? 80 : 100,
        y: isTitle ? 525 : 600,
        width: isTitle ? 560 : 520,
        height: isTitle ? 68 : 42,
        rotation: 0,
        opacity: 1,
        visible: true,
        text: isTitle ? 'YOUR BRAND NAME' : 'EST. 2026',
        fontFamily: isTitle ? 'Outfit' : 'Plus Jakarta Sans',
        fontSize: isTitle ? 42 : 20,
        fontWeight: isTitle ? '700' : '600',
        fontStyle: 'normal',
        color: isTitle ? '#0F172A' : '#475569',
        align: 'center',
        ...patch,
      };
      nextLayers = [...current.layers, created];
    }
    setHistory((prev) =>
      prev.map((s, idx) => (idx === historyIdx ? { ...s, layers: nextLayers } : s))
    );
    setSelectedId(targetId);
  };

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;

  const undo = useCallback(() => {
    if (historyIdx > 0) setHistoryIdx((i) => i - 1);
  }, [historyIdx]);

  const redo = useCallback(() => {
    if (historyIdx < history.length - 1) setHistoryIdx((i) => i + 1);
  }, [historyIdx, history.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  // Preload image elements and render stage
  const renderToCanvas = useCallback(
    (canvas: HTMLCanvasElement, state: EditorState, showSelection: boolean) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      const scale = w / STAGE_SIZE;

      ctx.clearRect(0, 0, w, h);

      // Background
      if (state.background.mode === 'solid') {
        ctx.fillStyle = state.background.color1;
        ctx.fillRect(0, 0, w, h);
      } else if (state.background.mode === 'gradient') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, state.background.color1);
        grad.addColorStop(1, state.background.color2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (showSelection) {
        // Checkerboard preview for transparent background
        const cell = 20 * scale;
        for (let row = 0; row < h / cell; row++) {
          for (let col = 0; col < w / cell; col++) {
            ctx.fillStyle = (row + col) % 2 === 0 ? '#F1F5F9' : '#FFFFFF';
            ctx.fillRect(col * cell, row * cell, cell, cell);
          }
        }
      }

      for (const layer of state.layers) {
        if (!layer.visible) continue;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        const cx = (layer.x + layer.width / 2) * scale;
        const cy = (layer.y + layer.height / 2) * scale;
        ctx.translate(cx, cy);
        ctx.rotate((layer.rotation * Math.PI) / 180);
        const lw = layer.width * scale;
        const lh = layer.height * scale;

        if (layer.kind === 'shape') {
          ctx.fillStyle = layer.fill;
          ctx.strokeStyle = layer.stroke;
          ctx.lineWidth = layer.strokeWidth * scale;

          if (layer.shape === 'circle') {
            ctx.beginPath();
            ctx.ellipse(0, 0, lw / 2, lh / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            if (layer.strokeWidth > 0) ctx.stroke();
          } else if (layer.shape === 'rect') {
            ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
            if (layer.strokeWidth > 0) ctx.strokeRect(-lw / 2, -lh / 2, lw, lh);
          } else if (layer.shape === 'rounded-rect') {
            const r = Math.min(24 * scale, lw / 4, lh / 4);
            ctx.beginPath();
            ctx.roundRect(-lw / 2, -lh / 2, lw, lh, r);
            ctx.fill();
            if (layer.strokeWidth > 0) ctx.stroke();
          } else if (layer.shape === 'triangle') {
            ctx.beginPath();
            ctx.moveTo(0, -lh / 2);
            ctx.lineTo(lw / 2, lh / 2);
            ctx.lineTo(-lw / 2, lh / 2);
            ctx.closePath();
            ctx.fill();
            if (layer.strokeWidth > 0) ctx.stroke();
          } else if (layer.shape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(0, -lh / 2);
            ctx.lineTo(lw / 2, 0);
            ctx.lineTo(0, lh / 2);
            ctx.lineTo(-lw / 2, 0);
            ctx.closePath();
            ctx.fill();
            if (layer.strokeWidth > 0) ctx.stroke();
          } else if (layer.shape === 'star') {
            const spikes = 5;
            const outerR = Math.min(lw, lh) / 2;
            const innerR = outerR * 0.45;
            ctx.beginPath();
            for (let i = 0; i < spikes * 2; i++) {
              const r = i % 2 === 0 ? outerR : innerR;
              const angle = (i * Math.PI) / spikes - Math.PI / 2;
              const px = Math.cos(angle) * r;
              const py = Math.sin(angle) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            if (layer.strokeWidth > 0) ctx.stroke();
          } else if (layer.shape === 'line') {
            ctx.fillRect(-lw / 2, -Math.max(2 * scale, lh / 2), lw, Math.max(4 * scale, lh));
          }
        } else if (layer.kind === 'text') {
          ctx.fillStyle = layer.color;
          ctx.font = `${layer.fontStyle} ${layer.fontWeight} ${layer.fontSize * scale}px "${layer.fontFamily}", sans-serif`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = layer.align;
          const tx = layer.align === 'left' ? -lw / 2 : layer.align === 'right' ? lw / 2 : 0;
          const lines = layer.text.split('\n');
          const lineHeight = layer.fontSize * 1.2 * scale;
          const startY = -((lines.length - 1) * lineHeight) / 2;
          lines.forEach((ln, idx) => {
            ctx.fillText(ln, tx, startY + idx * lineHeight, lw);
          });
        } else if (layer.kind === 'image') {
          const cached = imageCacheRef.current.get(layer.src);
          if (cached && cached.complete) {
            ctx.drawImage(cached, -lw / 2, -lh / 2, lw, lh);
          } else {
            ctx.fillStyle = '#E2E8F0';
            ctx.fillRect(-lw / 2, -lh / 2, lw, lh);
          }
        }

        if (showSelection && layer.id === selectedId) {
          ctx.strokeStyle = '#1D4ED8';
          ctx.lineWidth = 2 * scale;
          ctx.setLineDash([6 * scale, 4 * scale]);
          ctx.strokeRect(-lw / 2 - 4 * scale, -lh / 2 - 4 * scale, lw + 8 * scale, lh + 8 * scale);
        }

        ctx.restore();
      }
    },
    [selectedId]
  );

  useEffect(() => {
    // Load any uncached images
    let pending = false;
    for (const layer of current.layers) {
      if (layer.kind === 'image' && !imageCacheRef.current.has(layer.src)) {
        pending = true;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (canvasRef.current) {
            renderToCanvas(canvasRef.current, current, true);
          }
        };
        img.src = layer.src;
        imageCacheRef.current.set(layer.src, img);
      }
    }
    if (!pending && canvasRef.current) {
      renderToCanvas(canvasRef.current, current, true);
    } else if (canvasRef.current) {
      renderToCanvas(canvasRef.current, current, true);
    }
  }, [current, selectedId, renderToCanvas]);

  const addTextLayer = () => {
    const id = `text-${Date.now()}`;
    const newLayer: EditorLayer = {
      id,
      kind: 'text',
      name: `Text ${current.layers.filter((l) => l.kind === 'text').length + 1}`,
      x: 160,
      y: 320,
      width: 400,
      height: 64,
      rotation: 0,
      opacity: 1,
      visible: true,
      text: 'Custom Tagline',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 32,
      fontWeight: '600',
      fontStyle: 'normal',
      color: '#1D4ED8',
      align: 'center',
    };
    commitState({ ...current, layers: [...current.layers, newLayer] });
    setSelectedId(id);
  };

  const addShapeLayer = (shape: ShapeKind) => {
    const id = `shape-${Date.now()}`;
    const newLayer: EditorLayer = {
      id,
      kind: 'shape',
      name: `${shape.replace('-', ' ')}`,
      x: 260,
      y: 260,
      width: shape === 'line' ? 280 : 180,
      height: shape === 'line' ? 8 : 180,
      rotation: 0,
      opacity: 1,
      visible: true,
      shape,
      fill: '#1D4ED8',
      stroke: '#0F172A',
      strokeWidth: 0,
    };
    commitState({ ...current, layers: [...current.layers, newLayer] });
    setSelectedId(id);
  };

  const handleUploadImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = String(ev.target?.result || '');
      if (!src) return;
      const id = `img-${Date.now()}`;
      const newLayer: EditorLayer = {
        id,
        kind: 'image',
        name: file.name.slice(0, 24),
        x: 160,
        y: 160,
        width: 400,
        height: 400,
        rotation: 0,
        opacity: 1,
        visible: true,
        src,
      };
      commitState({ ...current, layers: [...current.layers, newLayer] });
      setSelectedId(id);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const duplicateLayer = (id: string) => {
    const target = current.layers.find((l) => l.id === id);
    if (!target) return;
    const copy = {
      ...target,
      id: `${target.kind}-${Date.now()}`,
      name: `${target.name} Copy`,
      x: Math.min(STAGE_SIZE - 80, target.x + 28),
      y: Math.min(STAGE_SIZE - 80, target.y + 28),
    } as EditorLayer;
    commitState({ ...current, layers: [...current.layers, copy] });
    setSelectedId(copy.id);
  };

  const deleteLayer = (id: string) => {
    const remaining = current.layers.filter((l) => l.id !== id);
    commitState({ ...current, layers: remaining });
    if (selectedId === id) {
      setSelectedId(remaining[remaining.length - 1]?.id || null);
    }
  };

  const moveLayer = (id: string, dir: 'up' | 'down') => {
    const idx = current.layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const nextIdx = dir === 'up' ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= current.layers.length) return;
    const copy = [...current.layers];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    commitState({ ...current, layers: copy });
  };

  const toggleVisibility = (id: string) => {
    const next = current.layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    commitState({ ...current, layers: next });
  };

  // Pointer drag on canvas stage
  const getStageCoords = (e: PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * STAGE_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * STAGE_SIZE,
    };
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    const pt = getStageCoords(e);
    // Pick topmost visible layer hitting point
    for (let i = current.layers.length - 1; i >= 0; i--) {
      const l = current.layers[i];
      if (!l.visible) continue;
      if (pt.x >= l.x && pt.x <= l.x + l.width && pt.y >= l.y && pt.y <= l.y + l.height) {
        setSelectedId(l.id);
        dragRef.current = {
          layerId: l.id,
          startClientX: pt.x,
          startClientY: pt.y,
          origX: l.x,
          origY: l.y,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }
    setSelectedId(null);
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = getStageCoords(e);
    const dx = pt.x - dragRef.current.startClientX;
    const dy = pt.y - dragRef.current.startClientY;
    const targetId = dragRef.current.layerId;
    const nextX = Math.round(dragRef.current.origX + dx);
    const nextY = Math.round(dragRef.current.origY + dy);

    setHistory((prev) =>
      prev.map((s, idx) =>
        idx === historyIdx
          ? {
              ...s,
              layers: s.layers.map((l) =>
                l.id === targetId ? ({ ...l, x: nextX, y: nextY } as EditorLayer) : l
              ),
            }
          : s
      )
    );
  };

  const handleStagePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      // Push drag snapshot cleanly to undo stack
      commitState({ ...current, layers: [...current.layers] });
    }
  };

  const serializeEditorStateToSvg = (state: EditorState): string => {
    const defs =
      state.background.mode === 'gradient'
        ? `<defs><linearGradient id="editorBg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${escapeXml(state.background.color1)}" /><stop offset="100%" stop-color="${escapeXml(state.background.color2)}" /></linearGradient></defs>`
        : '';

    const bg =
      state.background.mode === 'transparent'
        ? ''
        : state.background.mode === 'gradient'
        ? `<rect x="0" y="0" width="${STAGE_SIZE}" height="${STAGE_SIZE}" fill="url(#editorBg)" />`
        : `<rect x="0" y="0" width="${STAGE_SIZE}" height="${STAGE_SIZE}" fill="${escapeXml(state.background.color1)}" />`;

    const layersSvg = state.layers
      .filter((l) => l.visible)
      .map((layer) => {
        const cx = layer.x + layer.width / 2;
        const cy = layer.y + layer.height / 2;
        const lw = layer.width;
        const lh = layer.height;
        const transform = `translate(${cx}, ${cy}) rotate(${layer.rotation})`;
        let inner = '';

        if (layer.kind === 'shape') {
          const fill = escapeXml(layer.fill);
          const stroke = escapeXml(layer.stroke);
          const sw = layer.strokeWidth;
          if (layer.shape === 'circle') {
            inner = `<ellipse cx="0" cy="0" rx="${lw / 2}" ry="${lh / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else if (layer.shape === 'rect') {
            inner = `<rect x="${-lw / 2}" y="${-lh / 2}" width="${lw}" height="${lh}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else if (layer.shape === 'rounded-rect') {
            const rx = Math.min(24, lw / 4, lh / 4);
            inner = `<rect x="${-lw / 2}" y="${-lh / 2}" width="${lw}" height="${lh}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else if (layer.shape === 'triangle') {
            inner = `<polygon points="0,${-lh / 2} ${lw / 2},${lh / 2} ${-lw / 2},${lh / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else if (layer.shape === 'diamond') {
            inner = `<polygon points="0,${-lh / 2} ${lw / 2},0 0,${lh / 2} ${-lw / 2},0" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else if (layer.shape === 'star') {
            const spikes = 5;
            const outerR = Math.min(lw, lh) / 2;
            const innerR = outerR * 0.45;
            const pts: string[] = [];
            for (let i = 0; i < spikes * 2; i++) {
              const r = i % 2 === 0 ? outerR : innerR;
              const angle = (i * Math.PI) / spikes - Math.PI / 2;
              pts.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
            }
            inner = `<polygon points="${pts.join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
          } else {
            const barH = Math.max(4, lh);
            inner = `<rect x="${-lw / 2}" y="${-barH / 2}" width="${lw}" height="${barH}" fill="${fill}" />`;
          }
        } else if (layer.kind === 'text') {
          const tx = layer.align === 'left' ? -lw / 2 : layer.align === 'right' ? lw / 2 : 0;
          const anchor = layer.align === 'left' ? 'start' : layer.align === 'right' ? 'end' : 'middle';
          const lines = layer.text.split('\n');
          const lineHeight = layer.fontSize * 1.2;
          const startY = -((lines.length - 1) * lineHeight) / 2;
          inner = lines
            .map(
              (ln, idx) =>
                `<text x="${tx}" y="${startY + idx * lineHeight}" text-anchor="${anchor}" dominant-baseline="central" font-family="'${escapeXml(layer.fontFamily)}', sans-serif" font-size="${layer.fontSize}" font-weight="${layer.fontWeight}" font-style="${layer.fontStyle}" fill="${escapeXml(layer.color)}">${escapeXml(ln)}</text>`
            )
            .join('');
        } else if (layer.kind === 'image') {
          let href = layer.src;
          const cached = imageCacheRef.current.get(layer.src);
          if (cached && cached.complete && cached.naturalWidth > 0 && !href.startsWith('data:')) {
            try {
              const tmp = document.createElement('canvas');
              tmp.width = cached.naturalWidth;
              tmp.height = cached.naturalHeight;
              const tctx = tmp.getContext('2d');
              if (tctx) {
                tctx.drawImage(cached, 0, 0);
                href = tmp.toDataURL('image/png');
              }
            } catch {
              // Keep original URL if tainted
            }
          }
          inner = `<image href="${escapeXml(href)}" x="${-lw / 2}" y="${-lh / 2}" width="${lw}" height="${lh}" preserveAspectRatio="xMidYMid meet" />`;
        }

        return `<g transform="${transform}" opacity="${layer.opacity}">${inner}</g>`;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STAGE_SIZE} ${STAGE_SIZE}" width="${STAGE_SIZE}" height="${STAGE_SIZE}">${defs}${bg}${layersSvg}</svg>`;
  };

  const handleExport = async (format: ExportFormat) => {
    setExporting(format);
    setError(null);
    setRequiresEditPayment(false);
    try {
      if (isCatalogTemplate && templateContext?.productId) {
        if (!templateCanExportByCatalogTier) {
          throw new Error(
            `This is a Premium catalog template ($${(templateContext.price ?? 0).toFixed(2)}). Purchase this template first to export it with your brand name.`
          );
        }
        if (!authToken) {
          throw new Error('Please sign in or register first to claim your 5 Free template edits.');
        }
        if (!isTemplateSessionUnlocked) {
          const brandText = (brandLayer?.text || exportName || templateContext.title || 'Custom Brand').trim();
          const res = await fetch('/api/templates/edit-unlock', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              productId: templateContext.productId,
              brandName: brandText,
            }),
          });
          const json = await res.json();
          if (!json.ok) {
            if (json.requiresPayment) setRequiresEditPayment(true);
            throw new Error(json.message || 'Unable to unlock template export.');
          }
          setUnlockedSessionKey(currentSessionKey);
          setUnlockNotice(
            json.usedFreeQuota
              ? `Template edit unlocked using 1 Free Edit (${json.quota?.freeTemplateEditsRemaining ?? 0} free edits remaining).`
              : 'Template edit unlocked using 1 Premium Edit Credit.'
          );
          if (json.quota && onQuotaOrUserUpdated) {
            onQuotaOrUserUpdated(json.quota, json.user || null);
          }
        }
      }

      if (format === 'svg') {
        const svg = serializeEditorStateToSvg(current);
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        triggerBlobDownload(blob, `${sanitizeFilenameBase(exportName || 'artify-design')}.svg`);
        return;
      }
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = 1440;
      exportCanvas.height = 1440;
      renderToCanvas(exportCanvas, current, false);
      await exportCanvasAsFormat(exportCanvas, exportName || 'artify-design', format);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const freeEditsRemaining = quota?.freeTemplateEditsRemaining ?? 5;
  const templateEditCredits = quota?.templateEditCredits ?? 0;
  const templateEditPrice = quota?.templateEditPrice ?? 4.99;

  return (
    <div className="space-y-6">
      {/* Catalog Template Edit Quota Banner (First 5 Free, Remaining Premium) */}
      {isCatalogTemplate && templateContext && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-blue-700">Template Brand Customization</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  templateCanExportByCatalogTier
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-900 text-white'
                }`}
              >
                {templateContext.isFree
                  ? 'Free Template'
                  : templateContext.isUnlocked
                  ? 'Purchased Template'
                  : `Premium Template · $${(templateContext.price ?? 0).toFixed(2)}`}
              </span>
            </div>

            {!templateCanExportByCatalogTier ? (
              <p className="mt-1 text-sm text-slate-700">
                Preview your Brand Name live on <strong>{templateContext.title}</strong>. Purchase this Premium template to export unlocked high-resolution files.
              </p>
            ) : !authToken ? (
              <p className="mt-1 text-sm text-slate-700">
                Customize up to <strong>5 added templates for Free</strong> with your Brand Name. After 5 free edits, additional template edits switch to{' '}
                <strong>Premium (${templateEditPrice.toFixed(2)}/edit)</strong>.
              </p>
            ) : freeEditsRemaining > 0 ? (
              <p className="mt-1 text-sm font-semibold text-emerald-800">
                {freeEditsRemaining} of 5 Free Template Edits Remaining{' '}
                <span className="font-normal text-slate-600">
                  &middot; After 5 edits, additional edits require Premium (${templateEditPrice.toFixed(2)} each).
                </span>
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-800">
                Free template edits used (5/5) &middot; <strong>Premium Mode Active</strong> &middot; Credits Remaining:{' '}
                <strong className="font-mono text-blue-700">{templateEditCredits}</strong>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!templateCanExportByCatalogTier && templateContext.productId && onBuyProduct ? (
              <button
                type="button"
                onClick={() => onBuyProduct(templateContext.productId!)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                Buy &amp; Unlock Template (${(templateContext.price ?? 0).toFixed(2)})
              </button>
            ) : !authToken && onNavigate ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
                >
                  Register for 5 Free Edits
                </button>
              </>
            ) : onPurchaseEditCredits && freeEditsRemaining === 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => onPurchaseEditCredits(1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  <CreditCard className="h-3.5 w-3.5 text-blue-700" />
                  Buy 1 Edit Credit (${templateEditPrice.toFixed(2)})
                </button>
                <button
                  type="button"
                  onClick={() => onPurchaseEditCredits(3)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Buy 3-Pack (${(templateEditPrice * 3).toFixed(2)})
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Quick Brand Name & Tagline Editor */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Quick Brand Name Customizer
          </h3>
          <span className="text-[11px] text-slate-500">
            Type your brand name &amp; tagline to apply directly onto the design
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-12 items-end">
          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Your Brand Name</label>
            <input
              type="text"
              value={brandLayer?.text || ''}
              onChange={(e) => {
                updateQuickTextLayer('layer-text-init', { text: e.target.value });
                if (e.target.value.trim()) setExportName(e.target.value.trim());
              }}
              placeholder="Enter your brand name..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium"
            />
          </div>
          <div className="md:col-span-4">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Tagline (Optional)</label>
            <input
              type="text"
              value={taglineLayer?.text || ''}
              onChange={(e) => updateQuickTextLayer('layer-tagline-init', { text: e.target.value })}
              placeholder="e.g., ARTISAN COFFEE HOUSE"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Brand Font</label>
            <select
              value={brandLayer?.fontFamily || 'Outfit'}
              onChange={(e) => updateQuickTextLayer('layer-text-init', { fontFamily: e.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Text Color</label>
            <input
              type="color"
              value={brandLayer?.color || '#0F172A'}
              onChange={(e) => updateQuickTextLayer('layer-text-init', { color: e.target.value })}
              className="h-9 w-full cursor-pointer rounded-lg border border-slate-200"
            />
          </div>
        </div>
      </div>

      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addTextLayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <TypeIcon className="h-3.5 w-3.5 text-blue-700" />
            Add Text
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-blue-700" />
            Upload Image
            <input type="file" accept="image/*" onChange={handleUploadImage} className="sr-only" />
          </label>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
            <Shapes className="h-3.5 w-3.5 text-slate-500 mr-1" />
            {(
              [
                ['circle', 'Circle'],
                ['rounded-rect', 'Box'],
                ['triangle', 'Triangle'],
                ['star', 'Star'],
                ['diamond', 'Diamond'],
                ['line', 'Line'],
              ] as Array<[ShapeKind, string]>
            ).map(([shape, label]) => (
              <button
                key={shape}
                type="button"
                onClick={() => addShapeLayer(shape)}
                className="rounded px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-white cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canUndo}
            onClick={undo}
            title="Undo (Ctrl+Z)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redo}
            title="Redo (Ctrl+Shift+Z)"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="h-3.5 w-3.5" />
            Redo
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
        </div>
      </div>

      {unlockNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{unlockNotice}</span>
        </div>
      )}

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
          <span>{error}</span>
          {requiresEditPayment && onPurchaseEditCredits && (
            <button
              type="button"
              onClick={() => onPurchaseEditCredits(1)}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              Buy Edit Credit (${templateEditPrice.toFixed(2)})
            </button>
          )}
        </div>
      )}

      {/* Main Editor Grid */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Layers & Background */}
        <div className="space-y-4 lg:col-span-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Background</h3>
            <div className="grid grid-cols-3 gap-1.5">
              {(['solid', 'gradient', 'transparent'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => commitState({ ...current, background: { ...current.background, mode: m } })}
                  className={`rounded-md py-1.5 text-[11px] font-semibold capitalize cursor-pointer ${
                    current.background.mode === m
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m === 'transparent' ? 'None' : m}
                </button>
              ))}
            </div>
            {current.background.mode !== 'transparent' && (
              <div className="flex items-center gap-2 pt-1">
                <label className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span>Color 1</span>
                  <input
                    type="color"
                    value={current.background.color1}
                    onChange={(e) =>
                      commitState({ ...current, background: { ...current.background, color1: e.target.value } })
                    }
                    className="h-7 w-9 cursor-pointer rounded border border-slate-200"
                  />
                </label>
                {current.background.mode === 'gradient' && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <span>Color 2</span>
                    <input
                      type="color"
                      value={current.background.color2}
                      onChange={(e) =>
                        commitState({ ...current, background: { ...current.background, color2: e.target.value } })
                      }
                      className="h-7 w-9 cursor-pointer rounded border border-slate-200"
                    />
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Layers ({current.layers.length})
              </h3>
            </div>
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {[...current.layers].reverse().map((layer) => (
                <div
                  key={layer.id}
                  onClick={() => setSelectedId(layer.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${
                    selectedId === layer.id
                      ? 'border-blue-700 bg-blue-50 text-blue-950'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    {layer.kind === 'text' ? (
                      <TypeIcon className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                    ) : layer.kind === 'image' ? (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    ) : (
                      <Shapes className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                    )}
                    <span className="truncate font-medium">{layer.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveLayer(layer.id, 'up')}
                      title="Bring Forward"
                      className="rounded p-1 hover:bg-slate-200 cursor-pointer"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveLayer(layer.id, 'down')}
                      title="Send Backward"
                      className="rounded p-1 hover:bg-slate-200 cursor-pointer"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleVisibility(layer.id)}
                      title={layer.visible ? 'Hide' : 'Show'}
                      className="rounded p-1 hover:bg-slate-200 cursor-pointer"
                    >
                      {layer.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 text-slate-400" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center: Interactive Canvas Stage */}
        <div className="lg:col-span-6 flex flex-col items-center">
          <div className="w-full max-w-[540px] rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
            <canvas
              ref={canvasRef}
              width={STAGE_SIZE}
              height={STAGE_SIZE}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              className="aspect-square w-full cursor-move rounded-lg border border-slate-200 touch-none"
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Click any element on the canvas to select and drag to reposition. Export at 1440&times;1440px.
          </p>
        </div>

        {/* Right: Properties & Export */}
        <div className="space-y-4 lg:col-span-3">
          {selectedLayer ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Selected: {selectedLayer.kind}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => duplicateLayer(selectedLayer.id)}
                    title="Duplicate"
                    className="rounded border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLayer(selectedLayer.id)}
                    title="Delete"
                    className="rounded border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {selectedLayer.kind === 'text' && (
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Text Content</label>
                    <textarea
                      rows={2}
                      value={selectedLayer.text}
                      onChange={(e) => updateSelectedLayer({ text: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Font Family</label>
                    <select
                      value={selectedLayer.fontFamily}
                      onChange={(e) => updateSelectedLayer({ fontFamily: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Size (px)</label>
                      <input
                        type="number"
                        min={10}
                        max={180}
                        value={selectedLayer.fontSize}
                        onChange={(e) => updateSelectedLayer({ fontSize: Number(e.target.value) || 24 })}
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Color</label>
                      <input
                        type="color"
                        value={selectedLayer.color}
                        onChange={(e) => updateSelectedLayer({ color: e.target.value })}
                        className="h-8 w-full cursor-pointer rounded border border-slate-200"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateSelectedLayer({ color: hex })}
                        className="h-5 w-5 rounded border border-slate-300 cursor-pointer"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              )}

              {selectedLayer.kind === 'shape' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Fill Color</label>
                      <input
                        type="color"
                        value={selectedLayer.fill}
                        onChange={(e) => updateSelectedLayer({ fill: e.target.value })}
                        className="h-8 w-full cursor-pointer rounded border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">Stroke Color</label>
                      <input
                        type="color"
                        value={selectedLayer.stroke}
                        onChange={(e) => updateSelectedLayer({ stroke: e.target.value })}
                        className="h-8 w-full cursor-pointer rounded border border-slate-200"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Stroke Width ({selectedLayer.strokeWidth}px)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={18}
                      value={selectedLayer.strokeWidth}
                      onChange={(e) => updateSelectedLayer({ strokeWidth: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>
              )}

              {/* Transform Controls (Size, Position, Rotation, Opacity) */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Width</label>
                    <input
                      type="number"
                      min={20}
                      max={1200}
                      value={selectedLayer.width}
                      onChange={(e) => updateSelectedLayer({ width: Math.max(20, Number(e.target.value) || 40) })}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">Height</label>
                    <input
                      type="number"
                      min={4}
                      max={1200}
                      value={selectedLayer.height}
                      onChange={(e) => updateSelectedLayer({ height: Math.max(4, Number(e.target.value) || 40) })}
                      className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Rotation ({selectedLayer.rotation}&deg;)
                  </label>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selectedLayer.rotation}
                    onChange={(e) => updateSelectedLayer({ rotation: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Opacity ({Math.round(selectedLayer.opacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={selectedLayer.opacity}
                    onChange={(e) => updateSelectedLayer({ opacity: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
              Select a layer on the canvas or from the Layers panel to customize fonts, colors, dimensions, or rotation.
            </div>
          )}

          {/* Export Box */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Export Final Design</h3>
            <input
              type="text"
              value={exportName}
              onChange={(e) => setExportName(e.target.value)}
              placeholder="Filename"
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(['svg', 'png', 'jpg', 'pdf'] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={exporting !== null}
                  onClick={() => handleExport(fmt)}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2 py-2 text-xs font-semibold uppercase text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting === fmt ? '...' : fmt}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-6">
          <div className="relative max-w-xl w-full rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Design Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <PreviewStage current={current} renderToCanvas={renderToCanvas} />
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewStage({
  current,
  renderToCanvas,
}: {
  current: EditorState;
  renderToCanvas: (canvas: HTMLCanvasElement, state: EditorState, showSelection: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      renderToCanvas(ref.current, current, false);
    }
  }, [current, renderToCanvas]);

  return (
    <canvas
      ref={ref}
      width={STAGE_SIZE}
      height={STAGE_SIZE}
      className="aspect-square w-full rounded-xl border border-slate-200"
    />
  );
}
