import type { FromBoard } from '@simple/chat-core'
import { formatLocation, locationOf } from '@simple/contracts/table-values'
import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { View } from 'react-native'
import { create } from 'zustand'
import { useLocale } from '../../state/locale'
import { Button } from '../../ui/button'
import { BottomBar, Screen } from '../../ui/screen'
import { BoardFrame } from './board-frame'

interface Asking {
  title: string
  value: string | null
  onPick: (value: string) => void
}
const useAsking = create<{ asking: Asking | null }>(() => ({ asking: null }))

/** Mở bản đồ kín màn hình để chọn một chỗ. */
export function pickPlace(asking: Asking) {
  useAsking.setState({ asking })
  router.push('/place')
}

export function PickPlaceScreen() {
  const { t } = useLocale()
  const [asking] = useState(() => useAsking.getState().asking)
  const [value, setValue] = useState(asking?.value ?? null)
  const pick = useMemo(() => ({ value: locationOf(value) ?? null }), [value])
  // Mở lại app ngay ở trang này thì không còn biết đang chọn cho ô nào.
  useEffect(() => {
    if (!asking) router.back()
  }, [asking])
  if (!asking) return null
  const hear = (message: FromBoard) => {
    if (message.type === 'picked') setValue(formatLocation(message))
  }
  return (
    <View style={{ flex: 1 }}>
      <Screen fill title={asking.title}>
        <BoardFrame page="map" parts={{ pick }} onMessage={hear} />
      </Screen>
      <BottomBar>
        <Button
          disabled={!value || value === asking.value}
          onPress={() => {
            if (value) asking.onPick(value)
            router.back()
          }}
        >
          {t('map.use')}
        </Button>
      </BottomBar>
    </View>
  )
}
