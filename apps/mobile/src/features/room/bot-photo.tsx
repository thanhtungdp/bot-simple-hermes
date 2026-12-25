import { api } from '@simple/chat-core'
import type { AgentLook } from '@simple/contracts'
import { View } from 'react-native'
import { useEngine } from '../../state/chat'
import { useLocale } from '../../state/locale'
import { BotFace } from '../../ui/faces'
import { Sheet } from '../../ui/sheet'
import { PhotoField } from './photo-field'

/** Người quản lý bot đổi ảnh đại diện của bot. Các phần khác nằm trong cài đặt bot. */
export function BotPhoto({ agent, onClose }: { agent: AgentLook; onClose: () => void }) {
  const { t } = useLocale()
  const engine = useEngine()
  const { id, color, shape, avatar } = agent
  return (
    <Sheet title={t('bots.photo')} onClose={onClose}>
      <View style={{ paddingHorizontal: 22, paddingVertical: 12 }}>
        <PhotoField
          hint={t('bots.photoHint')}
          preview={<BotFace color={color} shape={shape} avatar={avatar} size={76} />}
          hasPhoto={Boolean(avatar)}
          onSave={async (image) => {
            await api.updateAgent(id, { avatar: image })
            await engine.refreshConversations()
          }}
        />
      </View>
    </Sheet>
  )
}
