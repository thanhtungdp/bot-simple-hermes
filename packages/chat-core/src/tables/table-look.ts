import type { Look } from '@simple/contracts'
import { searchKey } from '@simple/i18n'

/** Từ khóa trong tên, không dấu. Từ đứng trước được xét trước. */
const GUESSES: [RegExp, Look['icon'], Look['color']][] = [
  [/don (ban|hang|si|giao)|orders?\b/, 'cart', 'blue'],
  [/cong no|khoan thu|thu tien|thanh toan|hoa don|receivable|invoice|payment/, 'bill', 'red'],
  [/doanh thu|doanh so|bao cao|sales\b|revenue|report/, 'chart', 'green'],
  [/thu chi|chi phi|ngan sach|cash|expense|budget/, 'wallet', 'green'],
  [/cong thuc|dinh muc|recipe|formula/, 'recipe', 'pink'],
  [/me banh|lo banh|batch|bakery|banh/, 'bread', 'yellow'],
  [/xay xat|me say|san xuat|may moc|milling|production|machine/, 'factory', 'purple'],
  [/nguyen lieu|vat tu|ingredient|material/, 'layers', 'teal'],
  [/thu mua|nhap kho|nhap nguyen|mua hang|stock in|purchase/, 'truck', 'teal'],
  [/kho\b|ton kho|warehouse|inventory|stock/, 'garage', 'teal'],
  [/san pham|thanh pham|hang hoa|bao gia|product|goods/, 'box', 'purple'],
  [/diem ban|cua hang|dai ly|shop|store|outlet|dealer/, 'shop', 'yellow'],
  [/thu hoach|vung trong|cay|lua|nong|harvest|plot|crop|farm|paddy/, 'leaf', 'green'],
  [/nha cung cap|doi tac|nguon|supplier|partner|vendor/, 'hands', 'yellow'],
  [/khach|nguoi mua|customer|client|buyer|contact|lien he/, 'users', 'blue'],
  [/nhan (su|vien)|staff|employee|team|\bto doi/, 'idCard', 'pink'],
  [/cong ty|toa nha|company|account/, 'building', 'blue'],
  [/co hoi|deal|opportunit|muc tieu|goal|lead/, 'target', 'red'],
  [/chien dich|quang cao|noi dung|campaign|content|marketing/, 'megaphone', 'pink'],
  [/lich|calendar|schedule|cuoc hop|meeting/, 'calendar', 'red'],
  [/bao hanh|bao tri|sua chua|lap dat|warranty|maintenance|install/, 'tools', 'purple'],
  [/khao sat|dia diem|cong trinh|survey|site|location/, 'map', 'red'],
  [/nhat ky|cong viec|viec|task|diary|checklist|log/, 'checklist', 'green'],
  [/hop dong|du an|dich vu|contract|project|service/, 'briefcase', 'blue'],
]

const COLORS = ['blue', 'green', 'purple', 'teal', 'yellow', 'pink'] as const

/** Icon của bộ dữ liệu hoặc bảng. Chưa ai chọn thì đoán theo tên, để bảng cũ cũng có ngay. */
export function tableLook(
  item: { id: string; name: string; look: Look | null },
  fallback: Look['icon'] = 'table',
): Look {
  if (item.look) return item.look
  const name = searchKey(item.name)
  const found = GUESSES.find(([words]) => words.test(name))
  if (found) return { icon: found[1], color: found[2] }
  const sum = [...item.id].reduce((total, char) => total + char.charCodeAt(0), 0)
  return { icon: fallback, color: COLORS[sum % COLORS.length] ?? 'blue' }
}
