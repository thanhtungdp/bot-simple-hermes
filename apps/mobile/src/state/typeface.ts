import type { ReadingStyle } from '@simple/brand'
import { loadAsync } from 'expo-font'
import { useEffect, useState } from 'react'
import { Platform, type TextStyle } from 'react-native'

type FontId = ReadingStyle['font']
export type Weight = 400 | 600 | 700
export interface Face {
  fontFamily: string | undefined
  fontWeight: TextStyle['fontWeight']
}
export type Typeface = Record<Weight, Face>

const WEIGHTS = [400, 600, 700] as const
const each = (face: (weight: Weight) => Face): Typeface => ({
  400: face(400),
  600: face(600),
  700: face(700),
})

/** Không nêu tên phông thì điện thoại tự dùng phông của nó, kể cả phông người dùng đã chọn cho máy. */
const SYSTEM = each((fontWeight) => ({ fontFamily: undefined, fontWeight }))

/** Đã đóng sẵn trong app. iOS chọn phông theo tên file, Android theo độ đậm trong cùng một họ. */
const BE_FILES = { 400: 'Regular', 600: 'SemiBold', 700: 'Bold' }
const BE = each((weight) => ({
  fontFamily: Platform.OS === 'ios' ? `BeVietnamPro-${BE_FILES[weight]}` : 'Be Vietnam Pro',
  fontWeight: weight,
}))

/** Các phông còn lại chỉ nạp khi có người chọn. */
const FILES = {
  lexend: {
    400: require('../../assets/fonts/Lexend_400.ttf'),
    600: require('../../assets/fonts/Lexend_600.ttf'),
    700: require('../../assets/fonts/Lexend_700.ttf'),
  },
  roboto: {
    400: require('../../assets/fonts/Roboto_400.ttf'),
    600: require('../../assets/fonts/Roboto_600.ttf'),
    700: require('../../assets/fonts/Roboto_700.ttf'),
  },
  serif: {
    400: require('../../assets/fonts/NotoSerif_400.ttf'),
    600: require('../../assets/fonts/NotoSerif_600.ttf'),
    700: require('../../assets/fonts/NotoSerif_700.ttf'),
  },
}
type Loaded = keyof typeof FILES
const nameOf = (id: Loaded, weight: Weight) => `simple-${id}-${weight}`
/** Mỗi độ đậm là một file riêng, nên không xin thêm độ đậm kẻo máy tô đậm chồng lên. */
const loadedFace = (id: Loaded) =>
  each((weight) => ({ fontFamily: nameOf(id, weight), fontWeight: 'normal' }))
const FACES: Record<FontId, Typeface> = {
  system: SYSTEM,
  be: BE,
  lexend: loadedFace('lexend'),
  roboto: loadedFace('roboto'),
  serif: loadedFace('serif'),
}

const ready = new Set<FontId>(['system', 'be'])

/** Phông đang chọn. Trong lúc nạp thì dùng tạm phông của máy. */
export function useTypeface(id: FontId): Typeface {
  const [, setLoaded] = useState<FontId>()
  useEffect(() => {
    if (ready.has(id)) return
    let live = true
    const files = FILES[id as Loaded]
    loadAsync(
      Object.fromEntries(WEIGHTS.map((weight) => [nameOf(id as Loaded, weight), files[weight]])),
    )
      .then(() => {
        ready.add(id)
        if (live) setLoaded(id)
      })
      // Nạp không được thì chữ vẫn đọc được bằng phông của máy.
      .catch(() => {})
    return () => {
      live = false
    }
  }, [id])
  return ready.has(id) ? FACES[id] : SYSTEM
}
