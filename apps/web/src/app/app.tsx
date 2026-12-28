import { themeById } from '@simple/brand'
import { applyTheme, Spinner, ToastProvider } from '@simple/ui-web'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { ApprovalsPage } from '../features/approvals/approvals-page'
import { AccountFromLinkPage } from '../features/auth/account-from-link-page'
import { ForgotPage } from '../features/auth/forgot-page'
import { LoginPage } from '../features/auth/login-page'
import { ResetPage } from '../features/auth/reset-page'
import { CallProvider } from '../features/call/call-provider'
import { ChatPage } from '../features/chat/chat-page'
import { FilesPage } from '../features/library/files-page'
import { ChatProvider } from './chat-provider'
import { LocaleProvider, type LocaleWords, useLocale } from './locale'
import { OrganizationProvider } from './organization'
import { SessionProvider, useSession } from './session'
import { Shell } from './shell'
import { isDark } from './use-dark'

const WARM_MS = 4_000
const WelcomePage = lazy(() => import('../features/setup/welcome-page'))
const ChartPage = lazy(() => import('../features/chart/chart-page'))
const loadData = () => import('../features/data/data-page')
// Tải lại trang ngay ở mục Dữ liệu thì lấy phần mã của nó song song với việc mở phiên.
if (location.pathname.startsWith('/data')) void loadData()
// Còn lại thì đợi máy rảnh rồi lấy trước, để bấm sang Dữ liệu là mở ngay.
else setTimeout(() => void loadData().catch(() => {}), WARM_MS)
const DataPage = lazy(loadData)
const FormPage = lazy(() => import('../features/form/form-page'))
const SettingsPage = lazy(() => import('../features/settings/settings-page'))

applyTheme(themeById(undefined, isDark()))

function Waiting() {
  const { t } = useLocale()
  return (
    <div role="status" className="grid h-full w-full place-items-center text-accent">
      <span className="sr-only">{t('common.loading')}</span>
      <Spinner size={32} />
    </div>
  )
}

function SignedIn() {
  const { me } = useSession()
  const { pathname } = useLocation()
  if (me === undefined) return <Waiting />
  if (me === null) return <Navigate to="/login" replace state={{ from: pathname }} />
  return (
    <ChatProvider>
      <CallProvider>
        <Outlet />
      </CallProvider>
    </ChatProvider>
  )
}

export function App({ words }: { words: LocaleWords }) {
  return (
    <LocaleProvider first={words}>
      <ToastProvider>
        <BrowserRouter>
          <OrganizationProvider>
            <SessionProvider>
              <Suspense fallback={<Waiting />}>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/forgot" element={<ForgotPage />} />
                  <Route path="/setup" element={<AccountFromLinkPage kind="setup" />} />
                  <Route path="/join" element={<AccountFromLinkPage kind="join" />} />
                  <Route path="/reset" element={<ResetPage />} />
                  <Route path="/f/:token" element={<FormPage />} />
                  <Route element={<SignedIn />}>
                    <Route path="/welcome" element={<WelcomePage />} />
                    <Route element={<Shell />}>
                      <Route path="/" element={<ChatPage />} />
                      <Route path="/c/:id" element={<ChatPage />} />
                      <Route path="/c/:id/new" element={<ChatPage fresh />} />
                      <Route path="/c/:id/t/:threadId" element={<ChatPage />} />
                      <Route path="/c/:id/topic/:topicId" element={<ChatPage />} />
                      <Route path="/data/:tableId?" element={<DataPage />} />
                      <Route path="/data/b/:baseId" element={<DataPage />} />
                      <Route path="/data/:tableId/r/:recordId" element={<DataPage />} />
                      <Route path="/chart" element={<ChartPage />} />
                      <Route path="/files" element={<FilesPage />} />
                      <Route path="/approvals" element={<ApprovalsPage />} />
                      <Route path="/settings/:tab?" element={<SettingsPage />} />
                    </Route>
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </SessionProvider>
          </OrganizationProvider>
        </BrowserRouter>
      </ToastProvider>
    </LocaleProvider>
  )
}
