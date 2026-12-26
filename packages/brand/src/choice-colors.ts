/** Màu của các lựa chọn trong bảng dữ liệu: chữ đậm trên nền nhạt, giao diện tối thì ngược lại. */
export const CHOICE_TONES = {
  gray: { light: ['#3F4651', '#E4E6EB'], dark: ['#D3D8E0', '#3A404A'] },
  blue: { light: ['#123A75', '#D9E7FF'], dark: ['#BCD6FF', '#1F3B66'] },
  green: { light: ['#0F4F33', '#D5F2E1'], dark: ['#B4ECCD', '#18482F'] },
  yellow: { light: ['#5C4100', '#FFE9B3'], dark: ['#FFE09A', '#523D0A'] },
  red: { light: ['#7A1B17', '#FFDCD9'], dark: ['#FFC4BF', '#5E2421'] },
  purple: { light: ['#43257E', '#E8DEFF'], dark: ['#DACAFF', '#41306B'] },
  teal: { light: ['#0B4B53', '#CFF1F3'], dark: ['#A9E8EC', '#134A50'] },
  pink: { light: ['#77204A', '#FFDCEB'], dark: ['#FFC3DC', '#5C2541'] },
} as const

export type ChoiceTone = keyof typeof CHOICE_TONES

/** Biến CSS `--s-choice-blue` và `--s-choice-blue-ink` cho từng màu. */
export const choiceVariables = (dark = false): Record<string, string> =>
  Object.fromEntries(
    Object.entries(CHOICE_TONES).flatMap(([name, tone]) => {
      const [ink, background] = dark ? tone.dark : tone.light
      return [
        [`--s-choice-${name}`, background],
        [`--s-choice-${name}-ink`, ink],
      ]
    }),
  )
