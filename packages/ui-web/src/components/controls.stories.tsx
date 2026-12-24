import { BOT_COLORS, BOT_MOODS, BOT_SHAPES, type BotShapeName } from '@simple/brand'
import type { Meta } from '@storybook/react-vite'
import { useState } from 'react'
import { BotFace } from './bot-face'
import { Button, IconButton } from './button'
import { Checkbox, RadioCards, Switch } from './choices'
import { Dialog } from './dialog'
import { TextField } from './field'
import { Select } from './select'

export default { title: 'Thành phần cơ bản' } satisfies Meta

export const Buttons = () => (
  <div className="flex flex-wrap items-center gap-3">
    <Button>Gửi</Button>
    <Button variant="secondary">Sửa lại</Button>
    <Button variant="danger">Xóa</Button>
    <Button variant="quiet" icon="plus">
      Tạo bot
    </Button>
    <Button loading>Đang gửi</Button>
    <Button disabled>Bị khóa</Button>
    <IconButton icon="panel" label="Thông tin" />
    <IconButton icon="send" label="Gửi" filled />
  </div>
)

export const Fields = () => {
  const [text, setText] = useState('')
  const [server, setServer] = useState('a')
  return (
    <div className="flex max-w-md flex-col gap-5">
      <TextField label="Tên bot" hint="Tên mọi người nhìn thấy" value={text} onChange={setText} />
      <TextField
        label="Khóa API"
        error="Máy chủ từ chối khóa này"
        value="sai"
        onChange={() => {}}
      />
      <TextField label="Bị khóa" value="Không sửa được" onChange={() => {}} disabled />
      <Select
        label="Máy chủ"
        value={server}
        onChange={setServer}
        options={[
          { value: 'a', label: 'Máy chủ văn phòng' },
          { value: 'b', label: 'Máy chủ xưởng' },
        ]}
      />
    </div>
  )
}

export const Choices = () => {
  const [on, setOn] = useState(true)
  const [shape, setShape] = useState<BotShapeName>('round')
  const shapes = Object.keys(BOT_SHAPES) as BotShapeName[]
  return (
    <div className="flex max-w-md flex-col gap-3">
      <Checkbox label="Cho phép gửi file" checked={on} onChange={setOn} />
      <Checkbox label="Bị khóa" checked onChange={() => {}} disabled />
      <Switch label="Thông báo" checked={on} onChange={setOn} />
      <RadioCards
        label="Hình dáng"
        value={shape}
        onChange={setShape}
        options={shapes.map((value) => ({
          value,
          label: value,
          preview: <BotFace color={BOT_COLORS[0]} shape={value} size={40} />,
        }))}
      />
    </div>
  )
}

export const BotMoods = () => (
  <div className="flex flex-wrap gap-8">
    {BOT_MOODS.map((mood) => (
      <figure key={mood} className="flex flex-col items-center gap-3">
        <BotFace color={BOT_COLORS[1]} shape="square" mood={mood} size={96} />
        <figcaption>{mood}</figcaption>
      </figure>
    ))}
  </div>
)

export const DialogBox = () => {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Mở</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Nối máy chủ" closeLabel="Đóng">
        Nội dung hộp thoại
      </Dialog>
    </>
  )
}
