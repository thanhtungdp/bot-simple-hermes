import { Button, Tabs } from '@simple/ui-web'
import { useState } from 'react'
import { useLocale } from '../../app/locale'
import { copyText } from '../../lib/copy'
import { MCP_CLIENTS, type McpClient, mcpSample } from './mcp-samples'

/** Chọn ứng dụng rồi chép đoạn cấu hình. `apiKey` trống thì để chỗ cho người dùng điền khóa. */
export function ConnectSamples({ apiKey }: { apiKey?: string }) {
  const { t } = useLocale()
  const [client, setClient] = useState<McpClient>('claude')
  const sample = mcpSample(client, location.origin, apiKey ?? t('api.keyHere'))
  return (
    <Tabs
      label={t('api.howTo')}
      value={client}
      onChange={setClient}
      items={MCP_CLIENTS.map((value) => ({
        value,
        label: t(`api.client.${value}`),
        content: (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted">{t(`api.client.${value}Hint`)}</p>
            <pre className="max-h-60 w-full overflow-auto rounded-2xl bg-row p-3 text-[13px] whitespace-pre-wrap wrap-anywhere">
              {sample}
            </pre>
            <Button
              variant="secondary"
              icon="copy"
              onClick={() => void copyText(t, sample, t('api.copied'))}
            >
              {t('api.copySample')}
            </Button>
          </div>
        ),
      }))}
    />
  )
}
