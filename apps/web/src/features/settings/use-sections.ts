import { TEXT_FONTS, themeById } from '@simple/brand'
import type { Permission } from '@simple/contracts'
import { LOCALES } from '@simple/i18n'
import type { IconName } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'

export interface Section {
  id: string
  icon: IconName
  label: string
  /** Lựa chọn đang dùng hoặc nội dung bên trong, hiện dưới tên ở danh sách trên điện thoại. */
  detail?: string | undefined
  permission?: Permission
}

/** Các mục cài đặt người này được mở, chia theo nhóm. */
export function useSections(): Section[][] {
  const { t, locale } = useLocale()
  const { permissions, theme, reading } = useMe()
  const font = TEXT_FONTS.find(({ id }) => id === reading?.font)?.name
  const groups: Section[][] = [
    [{ id: 'profile', icon: 'user', label: t('settings.profile') }],
    [
      {
        id: 'theme',
        icon: 'palette',
        label: t('settings.look'),
        detail: [themeById(theme).name[locale], LOCALES.find(({ id }) => id === locale)?.name].join(
          ', ',
        ),
      },
      {
        id: 'text',
        icon: 'text',
        label: t('text.title'),
        detail: reading && [t(`text.size${reading.size}`), font].join(', '),
      },
      {
        id: 'notifications',
        icon: 'bell',
        label: t('push.title'),
        detail: t('settings.notificationsDetail'),
      },
    ],
    [
      {
        id: 'people',
        icon: 'users',
        label: t('people.title'),
        detail: t('settings.peopleDetail'),
        permission: 'users.manage',
      },
      {
        id: 'agents',
        icon: 'connect',
        label: t('settings.agents'),
        detail: t('settings.agentsDetail'),
        permission: 'agents.manage',
      },
      {
        id: 'api',
        icon: 'link',
        label: t('api.title'),
        detail: t('api.detail'),
        permission: 'apiKeys.manage',
      },
      {
        id: 'organization',
        icon: 'building',
        label: t('organization.title'),
        detail: t('settings.organizationDetail'),
        permission: 'system.manage',
      },
      {
        id: 'system',
        icon: 'server',
        label: t('system.title'),
        detail: t('settings.systemDetail'),
        permission: 'system.manage',
      },
    ],
  ]
  return groups
    .map((group) =>
      group.filter(({ permission }) => !permission || permissions.includes(permission)),
    )
    .filter((group) => group.length > 0)
}
