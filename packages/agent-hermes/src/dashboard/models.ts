import type { AgentEndpoint, AgentModels } from '@simple/agent-core'
import { z } from 'zod'
import { callSignedIn, expectOk, readJson } from './session'

/** Hermes hỏi lại từng nhà cung cấp khi làm mới danh sách hoặc kiểm tra mô hình vừa chọn. */
const TIMEOUT_MS = 60_000

const Options = z.looseObject({
  model: z.string().nullish(),
  provider: z.string().nullish(),
  providers: z.array(
    z.looseObject({
      slug: z.string(),
      name: z.string().nullish(),
      models: z.array(z.string()).catch([]),
      api_url: z.string().nullish(),
    }),
  ),
})
const Changed = z.looseObject({
  confirm_required: z.boolean().optional(),
  confirm_message: z.string().optional(),
})

/** Địa chỉ người dùng tự nhập, chưa đặt tên thành một nhà cung cấp trong Hermes. */
const UNNAMED: ReadonlySet<string> = new Set(['custom', 'local'])
const LOSES_UNNAMED =
  'Bot đang dùng một địa chỉ tự nhập chưa được đặt tên trên Hermes. Đổi sang nhà cung cấp khác thì Hermes quên địa chỉ và khóa đó, muốn dùng lại phải nhập lại bằng lệnh hermes model.'

async function readOptions(endpoint: AgentEndpoint, refresh = false) {
  const query = new URLSearchParams({ explicit_only: 'true' })
  if (endpoint.profile) query.set('profile', endpoint.profile)
  if (refresh) query.set('refresh', 'true')
  const path = `/api/model/options?${query}`
  const response = await callSignedIn(endpoint, path, 'GET', undefined, TIMEOUT_MS)
  return readJson(response, Options)
}

export const models: AgentModels = {
  async list(endpoint, refresh) {
    const { model, provider, providers } = await readOptions(endpoint, refresh)
    return {
      provider: provider || null,
      model: model || null,
      providers: providers
        .filter((item) => item.models.length > 0)
        .map((item) => ({ id: item.slug, name: item.name || item.slug, models: item.models })),
    }
  },

  async set(endpoint, { provider, model, confirmed }) {
    const now = await readOptions(endpoint)
    if (!confirmed && UNNAMED.has(now.provider ?? '') && provider !== now.provider) {
      return LOSES_UNNAMED
    }
    // Hermes không tự tìm lại địa chỉ chưa đặt tên, phải gửi kèm.
    const address =
      UNNAMED.has(provider) && now.providers.find(({ slug }) => slug === provider)?.api_url
    const body = {
      scope: 'main',
      provider,
      model,
      confirm_expensive_model: confirmed,
      ...(address && { base_url: address }),
      ...(endpoint.profile && { profile: endpoint.profile }),
    }
    const response = await callSignedIn(endpoint, '/api/model/set', 'POST', body, TIMEOUT_MS)
    if (!response.ok) await expectOk(response)
    const { confirm_required, confirm_message } = await readJson(response, Changed)
    return confirm_required ? confirm_message || 'Mô hình này có giá cao' : null
  },
}
