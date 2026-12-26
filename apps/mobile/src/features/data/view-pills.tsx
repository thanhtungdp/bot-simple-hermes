import { VIEW_LOOKS } from '@simple/chat-core'
import type { View as TableViewInfo } from '@simple/contracts'
import { useLocale } from '../../state/locale'
import { useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Txt } from '../../ui/text'
import { SidePills } from './side-pills'

function Face({ view, selected }: { view: TableViewInfo; selected: boolean }) {
  const { accent, muted } = useLook()
  return (
    <>
      <Icon name={VIEW_LOOKS[view.type].icon} size={17} color={selected ? accent : muted} />
      <Txt size={15} weight={600} tone={selected ? 'accent' : 'ink'}>
        {view.name}
      </Txt>
    </>
  )
}

/** Các cách xem đã lưu của bảng. */
export function ViewPills(props: {
  views: readonly TableViewInfo[]
  selected: string
  onSelect: (id: string) => void
}) {
  const { t } = useLocale()
  return (
    <SidePills
      label={t('data.views')}
      selected={props.selected}
      onSelect={props.onSelect}
      items={props.views.map((view) => ({
        id: view.id,
        label: view.name,
        view: (selected) => <Face view={view} selected={selected} />,
      }))}
    />
  )
}
