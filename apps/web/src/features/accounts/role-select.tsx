import type { GrantableRole } from '@simple/contracts'
import { Select } from '@simple/ui-web'
import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'

/** Chỉ chủ sở hữu cấp được vai trò quản trị. */
export function RoleSelect(props: {
  value: GrantableRole
  onChange: (role: GrantableRole) => void
  disabled?: boolean
}) {
  const { t } = useLocale()
  const roles: GrantableRole[] = useMe().role === 'owner' ? ['member', 'admin'] : ['member']
  return (
    <Select
      {...props}
      label={t('settings.role')}
      hint={t(props.value === 'admin' ? 'role.adminHint' : 'role.memberHint')}
      options={roles.map((value) => ({ value, label: t(`role.${value}`) }))}
    />
  )
}
