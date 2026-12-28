import { Toast } from '@base-ui/react/toast'
import type { ReactNode } from 'react'
import { TooltipLayer } from './tooltip'

const manager = Toast.createToastManager()

const SHOWN_MS = 5000

/** Tự đếm giờ, vì Base UI dừng đếm khi cửa sổ mất tiêu điểm khiến thông báo cũ nằm lại mãi. */
export const toast = (message: string) => {
  const id = manager.add({ description: message, timeout: 0 })
  setTimeout(() => manager.close(id), SHOWN_MS)
}

function ToastList() {
  const { toasts } = Toast.useToastManager()
  return toasts.map((item) => (
    <Toast.Root
      key={item.id}
      toast={item}
      className="w-fit max-w-full animate-pop rounded-3xl bg-ink px-5 py-3 text-surface shadow-pop"
    >
      <Toast.Description />
    </Toast.Root>
  ))
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <Toast.Provider toastManager={manager}>
      {children}
      <TooltipLayer />
      {/* Khung trải ngang màn hình nên không được nhận chuột, nếu không nó chặn mọi nút nằm cùng hàng. */}
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-4 top-[calc(76px+env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  )
}
