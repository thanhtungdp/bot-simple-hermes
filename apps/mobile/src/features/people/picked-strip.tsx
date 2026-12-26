import type { Contact } from '@simple/chat-core'
import { type ComponentRef, useRef } from 'react'
import { ScrollView, View } from 'react-native'
import Animated, { FadeOut, LinearTransition, ZoomIn } from 'react-native-reanimated'
import { useLocale } from '../../state/locale'
import { makeStyles, useLook } from '../../state/theme'
import { Icon } from '../../ui/icon'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'
import { SideScroll } from '../swipe-back/swipe-back'
import { Face } from './contact-list'

const useStyles = makeStyles((look) => ({
  strip: { flexGrow: 0, marginTop: -10, marginHorizontal: -14 },
  inside: { paddingHorizontal: 12, paddingVertical: 8, gap: 4 },
  item: { width: 66, alignItems: 'center', gap: 4, borderRadius: 14, paddingVertical: 2 },
  cross: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: look.surface,
    backgroundColor: look.muted,
  },
}))

/** Những người vừa chọn, bấm vào để bỏ. Nằm dưới danh sách để danh sách không nhảy khi chọn người đầu tiên. Chọn thêm thì hàng tự cuộn tới người mới. */
export function PickedStrip(props: {
  picked: readonly Contact[]
  onRemove: (item: Contact) => void
}) {
  const { t } = useLocale()
  const look = useLook()
  const styles = useStyles()
  const strip = useRef<ComponentRef<typeof ScrollView>>(null)
  const count = useRef(0)
  if (props.picked.length === 0) return null
  return (
    <SideScroll>
      <ScrollView
        ref={strip}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={styles.strip}
        contentContainerStyle={styles.inside}
        onContentSizeChange={(width) => {
          if (width > count.current) strip.current?.scrollToEnd()
          count.current = width
        }}
      >
        {props.picked.map((item) => (
          <Animated.View
            key={item.id}
            entering={ZoomIn.duration(150)}
            exiting={FadeOut.duration(100)}
            layout={LinearTransition.duration(150)}
          >
            <Press
              accessibilityLabel={t('channel.unpick', { name: item.name })}
              onPress={() => props.onRemove(item)}
              style={styles.item}
            >
              <View>
                <Face item={item} size={46} />
                <View style={styles.cross}>
                  <Icon name="close" size={11} color={look.surface} />
                </View>
              </View>
              <Txt size={12} numberOfLines={1}>
                {item.name}
              </Txt>
            </Press>
          </Animated.View>
        ))}
      </ScrollView>
    </SideScroll>
  )
}
