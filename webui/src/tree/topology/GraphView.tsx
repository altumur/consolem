import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useStore } from "zustand";
import { useT } from "../../core/i18n/I18n";
import type { Graph, GraphNode, Point } from "./graph";
import { sceneOf, type Camera } from "./scene";

const RADIUS = { domain: 8, cluster: 6.5, server: 4.5 };
const COLOR = { domain: "var(--tx)", cluster: "var(--one-palette-amber)", server: "var(--bl)" };
/** Подписи серверов на большой схеме мешают: они видны при увеличении и под курсором */
const FEW = 40;

interface Props {
  graph: Graph;
  selected: string;
  onPick: (node: GraphNode) => void;
}
/** Схема: узлы тянутся друг за другом; колесо — масштаб, узел и фон перетаскивают. */
export function GraphView({ graph, selected, onPick }: Props) {
  const t = useT();
  const svg = useRef<SVGSVGElement>(null);
  const scene = sceneOf(graph.nodes[0]?.id ?? "");
  const { points, whole, camera } = useStore(scene.look);
  const [size, setSize] = useState({ w: 900, h: 480 });
  const fit = useMemo(() => fitted(whole, size), [whole, size]);
  const drag = useRef<{ node: GraphNode | null; from: Point; start: Point; far: boolean } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [tip, setTip] = useState<Point | null>(null);
  const view = camera ?? fit;
  const at = (id: string): Point => points.get(id) ?? { x: 0, y: 0 };
  const setCamera = (next: Camera) => scene.look.setState({ camera: next });

  useLayoutEffect(() => {
    scene.show(graph);
    return scene.stop;
  }, [graph, scene]);

  // Точка экрана в координатах рисунка
  const inSvg = (e: { clientX: number; clientY: number }): Point => {
    const matrix = svg.current?.getScreenCTM()?.inverse();
    if (!matrix) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  };
  const onWheel = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    const zoom = Math.min(4, Math.max(0.15, view.zoom * Math.exp(-e.deltaY * 0.0015)));
    const p = inSvg(e);
    const k = zoom / view.zoom;
    setCamera({ zoom, x: p.x - (p.x - view.x) * k, y: p.y - (p.y - view.y) * k });
  });
  // React вешает wheel пассивным: страница прокручивалась бы вместе с масштабом
  useEffect(() => {
    const el = svg.current;
    const listen = (e: WheelEvent) => onWheel(e);
    el?.addEventListener("wheel", listen, { passive: false });
    return () => el?.removeEventListener("wheel", listen);
  }, []);

  useEffect(() => {
    if (!svg.current) return;
    const watch = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width || 900, h: e.contentRect.height || 480 });
    });
    watch.observe(svg.current);
    return () => watch.disconnect();
  }, []);

  const down = (e: PointerEvent, node: GraphNode | null) => {
    e.stopPropagation();
    svg.current?.setPointerCapture(e.pointerId);
    drag.current = { node, from: inSvg(e), start: node ? at(node.id) : view, far: false };
    if (!node) return;
    scene.hold(node.id);
  };
  const move = (e: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect();
    if (box) setTip({ x: e.clientX - box.x + 14, y: e.clientY - box.y + 10 });
    const d = drag.current;
    if (!d) return;
    const p = inSvg(e);
    const dx = p.x - d.from.x;
    const dy = p.y - d.from.y;
    if (!d.far && Math.hypot(dx, dy) < 4) return;
    d.far = true;
    if (d.node) {
      scene.hold(d.node.id, { x: d.start.x + dx / view.zoom, y: d.start.y + dy / view.zoom });
    } else setCamera({ zoom: view.zoom, x: d.start.x + dx, y: d.start.y + dy });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.node) return;
    scene.release(d.node.id);
    if (!d.far) onPick(d.node);
  };

  const near = new Set(graph.edges.filter((e) => hover !== null && e.includes(hover)).flat());
  const hovered = graph.nodes.find((n) => n.id === hover);
  const font = 11 / Math.max(view.zoom, 0.6);
  return (
    <div className="g7-stage">
      <svg
        ref={svg}
        role="group"
        aria-label={t("topo.title")}
        viewBox={`${-size.w / 2} ${-size.h / 2} ${size.w} ${size.h}`}
        style={{
          width: "100%",
          display: "block",
          height: "max(360px, calc(100vh - 290px))",
          touchAction: "none",
          cursor: "grab",
        }}
        onPointerDown={(e) => down(e, null)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          if (drag.current) drag.current.far = true;
          up();
        }}
      >
        <g transform={`translate(${view.x} ${view.y}) scale(${view.zoom})`}>
          {graph.edges.map(([a, b]) => {
            const p = at(a);
            const q = at(b);
            const on = hover === a || hover === b;
            return (
              <line
                key={`${a}|${b}`}
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={on ? "var(--bl)" : "var(--mu)"}
                strokeWidth={(on ? 1.6 : 1) / view.zoom}
                opacity={on ? 1 : hover !== null ? 0.12 : 0.35}
              />
            );
          })}
          {graph.nodes.map((node) => {
            const { x, y } = at(node.id);
            const mine = node.id === selected;
            const r = mine ? 9 : RADIUS[node.kind];
            const dim = hover !== null && hover !== node.id && !near.has(node.id);
            const named =
              graph.nodes.length < FEW || mine || node.kind !== "server" || near.has(node.id) || view.zoom > 1.4;
            return (
              <g
                key={node.id}
                role="button"
                tabIndex={0}
                aria-label={node.name}
                transform={`translate(${x} ${y})`}
                opacity={dim ? 0.2 : 1}
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => down(e, node)}
                onPointerEnter={() => setHover(node.id)}
                onPointerLeave={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onPick(node);
                }}
              >
                {/* Мелкий узел иначе не поймать */}
                <circle r={r + 8 / view.zoom} fill="transparent" />
                <circle
                  r={r}
                  fill={node.offline ? "var(--one-danger)" : COLOR[node.kind]}
                  stroke={mine ? "var(--tx)" : undefined}
                  strokeWidth={2.5 / view.zoom}
                />
                {named && !dim && (
                  <text
                    fontFamily="system-ui,sans-serif"
                    y={r + font}
                    textAnchor="middle"
                    fontSize={font}
                    fill="var(--tx)"
                  >
                    {node.name}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      {hovered && tip && (
        <div className="g7-tip" style={{ display: "block", insetInlineStart: tip.x, insetBlockStart: tip.y }}>
          <b>{hovered.name}</b>
          <span>
            {[t(`topo.kind.${hovered.kind}`), hovered.offline && t("card.link.offline")].filter(Boolean).join(" · ")}
          </span>
        </div>
      )}
      <div className="g7-hint">{t("topo.hint")}</div>
    </div>
  );
}

/** Схема целиком в окне. */
function fitted(points: readonly Point[], { w, h }: { w: number; h: number }): Camera {
  if (!points.length) return { zoom: 1, x: 0, y: 0 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const zoom = Math.min(2.2, Math.max(0.15, Math.min(w / (x1 - x0 + 80), h / (y1 - y0 + 80))));
  return { zoom, x: (-(x0 + x1) / 2) * zoom, y: (-(y0 + y1) / 2) * zoom };
}
