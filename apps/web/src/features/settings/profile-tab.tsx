import { useLocale } from '../../app/locale'
import { useMe } from '../../app/session'
import { Card } from './card'
import { ProfileForm } from './profile-form'
import { SignOutButton } from './sign-out-button'

export function ProfileTab() {
  const { t } = useLocale()
  return (
    <Card lead title={t('settings.profile')}>
      <ProfileForm me={useMe()} />
      {/* Trên điện thoại, nút này nằm ở danh sách cài đặt. */}
      <div className="mt-6 border-t border-line pt-6 max-[599px]:hidden">
        <SignOutButton />
      </div>
    </Card>
  )
}
