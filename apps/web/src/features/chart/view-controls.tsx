import { cx, IconButton } from '@simple/ui-web'
import { MiniMap, useReactFlow } from '@xyflow/react'
import { useLocale } from '../../app/locale'
import { useColumns } from '../../lib/use-media'
import { type ChartNode, colorOf } from './nodes'
import { useChartView } from './use-view'

const STEP = { duration: 160 }

const mapColor = (node: ChartNode) =>
  node.type === 'frame' ? colorOf(node.data.department) : 'var(--s-surface)'

/** Nút phóng to, thu nhỏ và bản đồ nhỏ. */
export function ViewControls() {
  const { t } = useLocale()
  const columns = useColumns()
  const { zoomIn, zoomOut } = useReactFlow()
  const { fit } = useChartView()
  return (
    <>
      <div
        className={cx(
          'nopan absolute top-3 right-3 z-10 flex rounded-2xl border border-line bg-surface p-0.5',
          columns > 1 && 'flex-col',
        )}
      >
        <IconButton icon="plus" label={t('chart.zoomIn')} onClick={() => void zoomIn(STEP)} />
        <IconButton icon="minus" label={t('chart.zoomOut')} onClick={() => void zoomOut(STEP)} />
        <IconButton icon="expand" label={t('chart.fit')} onClick={() => fit()} />
      </div>
      {columns === 3 && (
        <MiniMap<ChartNode>
          pannable
          zoomable
          nodeColor={mapColor}
          nodeBorderRadius={14}
          style={{ width: 176, height: 116 }}
        />
      )}
    </>
  )
}
