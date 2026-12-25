import type { FileInfo } from '@simple/contracts'
import { Image } from 'expo-image'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, PixelRatio, View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated from 'react-native-reanimated'
import { type PdfPageSize, pdf } from '../../../modules/pdf'
import { makeStyles, useLook } from '../../state/theme'
import { Txt } from '../../ui/text'
import { localCopy } from './share-file'
import { useCanvas } from './use-canvas'

const GAP = 8
/** Vẽ sẵn bấy nhiêu trang ở trên và dưới khung. */
const AHEAD = 2
const MAX_DETAIL = 3

const useStyles = makeStyles((look) => ({
  fill: { flex: 1 },
  clip: { flex: 1, overflow: 'hidden' },
  canvas: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left' },
  page: { position: 'absolute', left: 0, right: 0, backgroundColor: look.surface },
  wait: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 28,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: look.secondary,
    pointerEvents: 'none',
  },
}))

function Page(props: { uri: string; index: number; top: number; height: number; pixels: number }) {
  const { uri, index, top, height, pixels } = props
  const styles = useStyles()
  const [drawn, setDrawn] = useState<string>()
  useEffect(() => {
    let gone = false
    pdf.draw(uri, index, pixels).then(
      (next) => !gone && setDrawn(next),
      () => {},
    )
    return () => {
      gone = true
    }
  }, [uri, index, pixels])
  return (
    <View style={[styles.page, { top, height }]}>
      {/* Bản nét hơn vẽ xong mới thay, nên lúc phóng to không bị chớp trắng. */}
      {drawn && (
        <Image source={{ uri: drawn }} cachePolicy="memory" contentFit="fill" style={styles.fill} />
      )}
    </View>
  )
}

interface Props {
  file: FileInfo
  width: number
  height: number
  onZoom: (zoomed: boolean) => void
}

function Document({
  uri,
  sizes,
  width,
  height,
  onZoom,
}: Omit<Props, 'file'> & { uri: string; sizes: PdfPageSize[] }) {
  const styles = useStyles()
  const tops = useMemo(() => {
    const list = [0]
    for (const size of sizes) {
      list.push((list.at(-1) ?? 0) + (width * size.height) / Math.max(1, size.width) + GAP)
    }
    return list
  }, [sizes, width])
  const { gesture, moved, sight } = useCanvas({ width, height, tops, onZoom })
  const sharp = Math.min(MAX_DETAIL, Math.ceil(sight.scale))
  const base = Math.round(width * PixelRatio.get())
  const from = Math.max(0, sight.first - AHEAD)
  const shown = sizes.slice(from, sight.last + AHEAD + 1)
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.clip} collapsable={false}>
        <Animated.View style={[styles.canvas, { width, height: tops.at(-1) }, moved]}>
          {shown.map((_, offset) => {
            const index = from + offset
            const top = tops[index] ?? 0
            const inSight = index >= sight.first && index <= sight.last
            return (
              <Page
                key={index}
                uri={uri}
                index={index}
                top={top}
                height={(tops[index + 1] ?? 0) - top - GAP}
                pixels={base * (inSight ? sharp : 1)}
              />
            )
          })}
        </Animated.View>
        {sizes.length > 1 && (
          <View style={styles.count}>
            <Txt size={13} weight={600}>
              {sight.first + 1}/{sizes.length}
            </Txt>
          </View>
        )}
      </View>
    </GestureDetector>
  )
}

/** Đọc PDF ngay trong app: kéo để cuộn, chụm hai ngón hoặc bấm đúp để phóng to. */
export function PdfFile({ file, onBroken, ...box }: Props & { onBroken: () => void }) {
  const { accent } = useLook()
  const styles = useStyles()
  const [loaded, setLoaded] = useState<{ uri: string; sizes: PdfPageSize[] }>()
  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ tải lại khi đổi file
  useEffect(() => {
    let gone = false
    let opened: string | undefined
    const load = async () => {
      const uri = await localCopy(file)
      opened = uri
      const sizes = await pdf.open(uri)
      if (!gone) setLoaded({ uri, sizes })
    }
    load().catch(() => !gone && onBroken())
    return () => {
      gone = true
      if (opened) void pdf.close(opened)
    }
  }, [file.id])
  if (!loaded) {
    return (
      <View style={styles.wait}>
        <ActivityIndicator color={accent} />
      </View>
    )
  }
  return <Document {...loaded} {...box} />
}
