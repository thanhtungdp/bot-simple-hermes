import { issuesOf } from '@simple/chat-core'
import { toast } from '@simple/ui-web'
import {
  applyNodeChanges,
  Background,
  type NodeChange,
  ReactFlow,
  SelectionMode,
  useReactFlow,
} from '@xyflow/react'
import { type PointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocale } from '../../app/locale'
import { useMedia } from '../../lib/use-media'
import { useChartEdit, useEditing, useShownChart } from './chart-context'
import { FrameCard } from './frame-node'
import { useHolderOf } from './holders'
import { type ChartNode, mergeNodes, toNodes } from './nodes'
import { SeatCard } from './seat-card'
import { useDrop } from './use-drop'
import { useTouchDrag } from './use-touch-drag'
import { MAX_ZOOM, MIN_ZOOM, useChartView } from './use-view'
import { ViewControls } from './view-controls'
import '@xyflow/react/dist/base.css'
import './chart.css'

const TYPES = { seat: SeatCard, frame: FrameCard }
/** Thẻ đang kéo nằm trên mọi thứ khác. */
const ON_TOP = 1000

export function Canvas() {
  const { t } = useLocale()
  const editing = useEditing()
  const chart = useShownChart()
  const holderOf = useHolderOf()
  const { open } = useChartEdit()
  const flow = useReactFlow<ChartNode>()
  const view = useChartView()
  const root = useRef<HTMLDivElement>(null)
  const { start, over, drop, cancel } = useDrop(root)

  // Chuột kéo ngay khi bấm, ngón tay thì phải giữ. Máy gập và máy tính bảng có thể dùng cả hai.
  const coarse = useMedia('(pointer: coarse)')
  const [mouse, setMouse] = useState(!coarse)
  const sense = ({ pointerType }: PointerEvent) => {
    const next = pointerType !== 'touch'
    // Phải đổi xong trước khi React Flow nhận chính lần chạm này.
    if (next !== mouse) flushSync(() => setMouse(next))
  }

  const wanted = useMemo(() => {
    const issues = editing ? issuesOf(chart, (id) => holderOf(id)?.kind === 'bot') : []
    return toNodes(chart, { editing, holderOf, issues })
  }, [chart, editing, holderOf])
  const [nodes, setNodes] = useState(wanted)
  useEffect(() => setNodes((now) => mergeNodes(now, wanted)), [wanted])
  const latest = useRef(wanted)
  latest.current = wanted

  const place = useCallback(
    (id: string, at: { x: number; y: number } | null) => {
      const home = latest.current.find((node) => node.id === id)
      if (!home) return
      const parent = home.parentId ? flow.getInternalNode(home.parentId) : undefined
      const base = parent?.internals.positionAbsolute ?? { x: 0, y: 0 }
      const moved = at
        ? {
            position: { x: at.x - base.x, y: at.y - base.y },
            className: 'dragging',
            zIndex: ON_TOP,
          }
        : { position: home.position, className: undefined, zIndex: home.zIndex }
      setNodes((now) =>
        now.map((node) => (node.id === id ? ({ ...node, ...moved } as ChartNode) : node)),
      )
    },
    [flow],
  )
  /** Thả xong mà sơ đồ không đổi thì thẻ vẫn phải về đúng chỗ. */
  const settle = () => setNodes((now) => mergeNodes(now, latest.current))

  useTouchDrag(root, editing, {
    start,
    place,
    over,
    cancel,
    drop: (items) => {
      flushSync(() => drop(items))
      settle()
    },
    tooFar: () => toast(t('chart.zoomFirst')),
  })

  const onNodesChange = useCallback(
    (changes: NodeChange<ChartNode>[]) => setNodes((now) => applyNodeChanges(changes, now)),
    [],
  )
  /** `position` là chỗ mới nhất, tính từ khung chứa nó. */
  const whereIs = ({ id, parentId, position }: ChartNode) => {
    const base = parentId ? flow.getInternalNode(parentId)?.internals.positionAbsolute : undefined
    return { id, x: position.x + (base?.x ?? 0), y: position.y + (base?.y ?? 0) }
  }
  const onDragStart = (dragged: ChartNode[]) => {
    start()
    const ids = new Set(dragged.map(({ id }) => id))
    setNodes((now) => now.map((node) => (ids.has(node.id) ? { ...node, zIndex: ON_TOP } : node)))
  }
  const onDragStop = (dragged: ChartNode[]) => {
    const items = dragged.map(whereIs)
    flushSync(() => drop(items))
    settle()
    // Vùng chọn che lên các ghế, thả xong thì bỏ để bấm được vào từng ghế.
    flow.setNodes((now) => now.map((node) => ({ ...node, selected: false })))
  }

  return (
    <div ref={root} onPointerDownCapture={sense} className="absolute inset-0">
      <ReactFlow<ChartNode>
        aria-label={t('chart.canvas')}
        className="chart-flow"
        nodes={nodes}
        nodeTypes={TYPES}
        onNodesChange={onNodesChange}
        nodesDraggable={editing && mouse}
        nodesConnectable={false}
        nodesFocusable={false}
        elementsSelectable={editing && mouse}
        elevateNodesOnSelect={false}
        disableKeyboardA11y
        deleteKeyCode={null}
        selectionMode={SelectionMode.Partial}
        // Bấm hơi lệch tay vẫn là bấm, không phải kéo.
        nodeDragThreshold={4}
        onNodeDragStart={(_event, _node, dragged) => onDragStart(dragged)}
        onNodeDrag={(_event, node, dragged) => {
          if (dragged.length === 1) over(whereIs(node))
        }}
        onNodeDragStop={(_event, _node, dragged) => onDragStop(dragged)}
        onSelectionDragStart={(_event, dragged) => onDragStart(dragged)}
        onSelectionDragStop={(_event, dragged) => onDragStop(dragged)}
        onPaneClick={() => open(null)}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        panOnScroll
        zoomOnDoubleClick={false}
        onInit={view.first}
      >
        <Background gap={22} size={1.6} />
        <ViewControls />
      </ReactFlow>
    </div>
  )
}
