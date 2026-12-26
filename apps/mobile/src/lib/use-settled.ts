import { useNavigation } from 'expo-router'
import { useEffect, useState } from 'react'

/** Máy không báo thì coi như trang đã vào xong sau chừng này. */
const LATEST_MS = 600

/** Trang đã trượt vào xong chưa. Việc nặng chờ tới lúc này, để đường trượt không bị khựng. */
export function useSettled(): boolean {
  const navigation = useNavigation()
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    const done = () => setSettled(true)
    const timer = setTimeout(done, LATEST_MS)
    const stop = navigation.addListener('transitionEnd' as never, done)
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [navigation])
  return settled
}
