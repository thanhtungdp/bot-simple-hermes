import { Alert } from 'react-native'
import { useLocale } from '../state/locale'

/** Hộp hỏi lại của chính điện thoại, cho những việc không lấy lại được. */
export function useConfirm() {
  const { t } = useLocale()
  return (question: { title: string; body?: string; action: string; onConfirm: () => void }) =>
    Alert.alert(
      question.title,
      question.body,
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: question.action, style: 'destructive', onPress: question.onConfirm },
      ],
      { cancelable: true },
    )
}
