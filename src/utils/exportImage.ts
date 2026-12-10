import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import type { AllNode } from '../types';

const MAX_DIMENSION = 2200;
const PADDING = 48;

function download(href: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
}

/**
 * Render the React Flow viewport as an image. The camera is rebuilt around the
 * node bounds so the export contains the whole diagram, not just what happens
 * to be visible on screen.
 */
export async function exportDiagramImage(
  nodes: AllNode[],
  kind: 'png' | 'svg',
): Promise<void> {
  if (nodes.length === 0) {
    throw new Error('There is nothing on the canvas to export.');
  }
  const viewport = document.querySelector('.react-flow__viewport');
  if (!(viewport instanceof HTMLElement)) {
    throw new Error('The canvas is not ready yet.');
  }

  const bounds = getNodesBounds(nodes);
  let width = Math.ceil(bounds.width) + PADDING * 2;
  let height = Math.ceil(bounds.height) + PADDING * 2;
  const largest = Math.max(width, height);
  if (largest > MAX_DIMENSION) {
    const factor = MAX_DIMENSION / largest;
    width = Math.max(320, Math.round(width * factor));
    height = Math.max(240, Math.round(height * factor));
  }

  const camera = getViewportForBounds(bounds, width, height, 0.1, 2, 0.02);
  const background =
    getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f5f5f8';
  const options = {
    width,
    height,
    backgroundColor: background,
    cacheBust: true,
    pixelRatio: 2,
    style: {
      width: `${width}px`,
      height: `${height}px`,
      transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`,
      transformOrigin: '0 0',
    },
  };

  if (kind === 'png') {
    const dataUrl = await toPng(viewport, options);
    download(dataUrl, 'er-diagram.png');
  } else {
    const dataUrl = await toSvg(viewport, options);
    download(dataUrl, 'er-diagram.svg');
  }
}
