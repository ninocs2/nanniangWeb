import type { ComputedRef, InjectionKey } from 'vue'

/** 公开资料页正在编辑的预览；其他设置页不提供，菜单改用已保存的资料。 */
export interface SettingsProfileDraft {
  userName: string
  account: string
  email: string
  avatarUrl: string
  bannerUrl: string
  bio: string
  birthday: string
  sexualOrientation: string
}

export const settingsProfilePreviewKey: InjectionKey<ComputedRef<SettingsProfileDraft | null>> = Symbol(
  'settingsProfilePreview'
)
