import type { Conversation, Topic } from '@simple/contracts'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useLocale } from '../../state/locale'
import { makeStyles } from '../../state/theme'
import { Press } from '../../ui/press'
import { Txt } from '../../ui/text'

const useStyles = makeStyles((look) => ({
  strip: { gap: 6, paddingHorizontal: 10, paddingBottom: 8 },
  chip: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: look.secondary,
  },
  current: { backgroundColor: look.accent },
  badge: {
    minWidth: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    backgroundColor: look.accent,
  },
}))

/** Các topic nằm thành một hàng vuốt ngang ngay dưới tên nhóm. */
export function TopicStrip({
  conversation,
  current,
}: {
  conversation: Conversation
  current: Topic
}) {
  const { t } = useLocale()
  const styles = useStyles()
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={t('topic.list')}
      contentContainerStyle={styles.strip}
    >
      {conversation.topics.map((topic) => {
        const { id, icon, title, unread, muted, general } = topic
        const on = id === current.id
        const name = general ? t('topic.general') : title
        return (
          <Press
            key={id}
            accessibilityLabel={unread > 0 ? t('topic.unread', { name, count: unread }) : name}
            accessibilityState={{ selected: on }}
            onPress={() => router.setParams({ topic: general ? '' : id, at: '', key: '' })}
            style={[styles.chip, on && styles.current]}
          >
            <Txt size={15}>{icon}</Txt>
            <Txt size={14} weight={600} tone={on ? 'onAccent' : 'ink'}>
              {name}
            </Txt>
            {unread > 0 && !on && !muted && (
              <View style={styles.badge}>
                <Txt size={11} weight={700} tone="onAccent">
                  {unread > 99 ? '99+' : unread}
                </Txt>
              </View>
            )}
          </Press>
        )
      })}
    </ScrollView>
  )
}
