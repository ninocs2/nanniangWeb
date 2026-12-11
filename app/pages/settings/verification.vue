<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  Check,
  Clock3,
  ExternalLink,
  ImageUp,
  Link2,
  LockKeyhole,
  MessageCircle,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Users
} from 'lucide-vue-next'
import {
  addProofLink,
  deleteProofImage,
  deleteProofLink,
  fetchMyVerification,
  isVerificationSuccess,
  normalizeProofImage,
  normalizeProofLink,
  normalizeVerificationStatusView,
  PROOF_IMAGE_MAX_BYTES,
  PROOF_IMAGE_MIME_PATTERN,
  submitVerification,
  uploadProofImage,
  useVerificationConfig,
  type InterestType,
  type ProofImage,
  type ProofLink,
  type VerificationStatusView,
  type ProofType
} from '@/api/verification'
import { alertService } from '@/utils/alertService'
import SettingsNav from '@/components/settings/SettingsNav.vue'

definePageMeta({
  titleKey: 'settings.verification.pageTitle',
  middleware: 'require-auth'
})

const { t } = useI18n()
const { localeTag, formatDateTime } = useLocaleIntl()
const route = useRoute()
const router = useRouter()
const { $api } = useNuxtApp()
const { isLoggedIn, accessToken } = useAuthSession()
const { data: verificationConfig } = await useVerificationConfig()

const view = ref<VerificationStatusView | null>(null)
// 未开启认证时不起骨架屏，页面直接落到「未开启」说明卡。
const loading = ref(verificationConfig.value?.enabled === true)
const loadError = ref('')
const submitting = ref(false)
const editMode = ref(false)

/** 表单草稿：提交成功后由后端返回的最新视图覆盖。 */
const selectedInterestTypes = ref<string[]>([])
const statement = ref('')
const motivation = ref('')
const consented = ref(false)

const imageProofType = ref('')
const linkProofType = ref('')
const linkUrl = ref('')
const imageInput = ref<HTMLInputElement | null>(null)
const uploadingImage = ref(false)
const addingLink = ref(false)
const removingImageId = ref<number | null>(null)
const removingLinkId = ref<number | null>(null)

/**
 * 图片证明材料只有本地上传后的 blob 预览地址，键是后端返回的图片 id。
 * 后端不会下发图片地址，界面也绝不缓存任何地址。
 */
const imagePreviews = ref<Record<number, string>>({})

const fieldErrors = reactive({
  interestTypes: '',
  statement: '',
  motivation: '',
  proofs: '',
  consent: '',
  link: ''
})

const verificationEnabled = computed(() => (
  view.value ? view.value.enabled === true : verificationConfig.value?.enabled === true
))

const statusLabel = computed(() => (
  view.value?.statusLabel?.trim() || view.value?.status || t('settings.verification.status.unknown')
))

const isPending = computed(() => view.value?.status === 'PENDING')
const isApproved = computed(() => view.value?.status === 'APPROVED')
const isRejected = computed(() => (
  view.value?.status === 'REJECTED'
  || view.value?.status === 'RESUBMISSION_REQUIRED'
))
const isFormStatus = computed(() => (
  view.value?.status === 'NOT_SUBMITTED' || isRejected.value
))
const isUnknownStatus = computed(() => (
  Boolean(view.value) && !isFormStatus.value && !isPending.value && !isApproved.value
))

const interestOptions = computed<InterestType[]>(() => {
  const fromView = view.value?.allowedInterestTypes ?? []
  if (fromView.length) return fromView
  return verificationConfig.value?.interestTypes ?? []
})

const proofOptions = computed(() => {
  const fromView = view.value?.allowedProofTypes ?? []
  if (fromView.length) return fromView
  return verificationConfig.value?.proofTypes ?? []
})

/** 图片材料可选类型：后端未标记用途时全部可用，保证兼容。 */
const imageProofOptions = computed(() => proofOptions.value.filter(
  option => option.appliesToImage !== false
))
/** 链接材料可选类型。 */
const linkProofOptions = computed(() => proofOptions.value.filter(
  option => option.appliesToLink !== false
))

const maxImages = computed(() => view.value?.maxImages ?? verificationConfig.value?.maxImages ?? 5)
const maxLinks = computed(() => view.value?.maxLinks ?? verificationConfig.value?.maxLinks ?? 5)
const images = computed<ProofImage[]>(() => view.value?.images ?? [])
const links = computed<ProofLink[]>(() => view.value?.links ?? [])
const proofCount = computed(() => images.value.length + links.value.length)
const imageLimitReached = computed(() => images.value.length >= maxImages.value)
const linkLimitReached = computed(() => links.value.length >= maxLinks.value)
const proofBusy = computed(() => uploadingImage.value || addingLink.value)

/** 列表分隔符跟随界面语言，避免其它语言里出现中文顿号。 */
const listSeparator = computed(() => new Intl.ListFormat(localeTag.value, { type: 'conjunction' }))

const interestTypeText = computed(() => {
  const labels = (view.value?.interestTypeLabels ?? []).filter(label => label.trim() !== '')
  if (labels.length) return listSeparator.value.format(labels)
  const codes = view.value?.interestTypes ?? []
  const matched = interestOptions.value
    .filter(option => codes.includes(option.code))
    .map(option => option.label)
  return matched.length ? listSeparator.value.format(matched) : '—'
})

/*
 * 表单是否可编辑一律按状态推导：PENDING 只读，APPROVED 需要先点「修改资料」，
 * 其余状态（未提交 / 被驳回 / 需补充材料）直接可编辑。
 * 后端 canEdit / canSubmit 缺失时统一降级为 false，因此不作为唯一的开关来源。
 */
const formLocked = computed(() => {
  if (!view.value) return true
  if (isPending.value) return true
  if (isApproved.value) return !editMode.value
  return false
})

const showForm = computed(() => {
  if (!view.value) return false
  if (isPending.value) return false
  if (isApproved.value) return editMode.value
  return true
})

const canPressSubmit = computed(() => {
  if (!view.value || submitting.value) return false
  if (isPending.value) return false
  if (isApproved.value) return editMode.value
  return true
})

const statementLength = computed(() => statement.value.trim().length)
const motivationLength = computed(() => motivation.value.trim().length)

const formTitle = computed(() => (
  isRejected.value || editMode.value
    ? t('settings.verification.form.editTitle')
    : t('settings.verification.form.submitTitle')
))
const formSubtitle = computed(() => (
  isRejected.value
    ? t('settings.verification.form.rejectedLead')
    : t('settings.verification.form.lead')
))
const submitLabel = computed(() => {
  if (submitting.value) return t('settings.verification.form.submitting')
  return isRejected.value
    ? t('settings.verification.form.resubmit')
    : t('settings.verification.form.submit')
})

const submitBlockedHint = computed(() => (
  proofBusy.value ? t('settings.verification.form.busy') : ''
))

const formatVerificationTime = (value: string | null | undefined) => {
  if (!value) return '—'
  const date = new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`)
  if (Number.isNaN(date.getTime())) return value
  return formatDateTime(date, {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
}

const resetFieldErrors = () => {
  fieldErrors.interestTypes = ''
  fieldErrors.statement = ''
  fieldErrors.motivation = ''
  fieldErrors.proofs = ''
  fieldErrors.consent = ''
  fieldErrors.link = ''
}

const interestOptionsOf = (next: VerificationStatusView) => (
  next.allowedInterestTypes.length
    ? next.allowedInterestTypes
    : verificationConfig.value?.interestTypes ?? []
)

/** 用后端返回的视图回填草稿，兴趣类型只保留当前仍被允许的代码。 */
const applyViewToForm = (next: VerificationStatusView) => {
  const allowed = interestOptionsOf(next).map(option => option.code)
  selectedInterestTypes.value = next.interestTypes
    .filter(code => !allowed.length || allowed.includes(code))
    .slice(0, 3)
  statement.value = next.statement
  motivation.value = next.motivation
}

const preferProofType = (options: ProofType[], keywords: string[]) => {
  if (!options.length) return ''
  const matched = options.find(option => (
    keywords.some(keyword => option.code.toUpperCase().includes(keyword))
  ))
  return matched?.code ?? options[0]?.code ?? ''
}

/** 按证明类型推一个默认选项，用户可以自己改。 */
const applyDefaultProofTypes = () => {
  if (!imageProofType.value) {
    imageProofType.value = preferProofType(imageProofOptions.value, ['IMAGE', 'PHOTO', 'SCREENSHOT'])
  }
  if (!linkProofType.value) {
    linkProofType.value = preferProofType(linkProofOptions.value, ['LINK', 'URL', 'PROFILE'])
  }
}

const revokeImagePreview = (imageId: number) => {
  const url = imagePreviews.value[imageId]
  if (!url) return
  URL.revokeObjectURL(url)
  const next: Record<number, string> = {}
  for (const [key, value] of Object.entries(imagePreviews.value)) {
    const id = Number(key)
    if (id !== imageId && value) next[id] = value
  }
  imagePreviews.value = next
}

const setImagePreview = (imageId: number, file: File) => {
  revokeImagePreview(imageId)
  imagePreviews.value = { ...imagePreviews.value, [imageId]: URL.createObjectURL(file) }
}

/** 只保留仍然存在于后端的图片预览，其余全部释放。 */
const pruneImagePreviews = () => {
  const alive = new Set((view.value?.images ?? []).map(item => item.id))
  for (const key of Object.keys(imagePreviews.value)) {
    const imageId = Number(key)
    if (!alive.has(imageId)) revokeImagePreview(imageId)
  }
}

const redirectToLogin = () => {
  void router.replace({
    path: '/taffy',
    query: { login: '1', return_to: route.fullPath }
  })
}

const loadMyVerification = async () => {
  if (!verificationEnabled.value) {
    loading.value = false
    return
  }
  if (!accessToken.value) {
    loading.value = false
    loadError.value = t('settings.verification.errors.sessionExpired')
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    const response = await fetchMyVerification($api, accessToken.value)
    if (!isVerificationSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.loadFailed'))
    }
    const next = normalizeVerificationStatusView(response.data)
    view.value = next
    if (next.status !== 'APPROVED') editMode.value = false
    applyViewToForm(next)
    applyDefaultProofTypes()
    pruneImagePreviews()
  } catch (error) {
    loadError.value = error instanceof Error && error.message
      ? error.message
      : t('settings.verification.errors.loadFailedRetry')
  } finally {
    loading.value = false
  }
}

const validateImageFile = (file: File) => {
  if (!PROOF_IMAGE_MIME_PATTERN.test(file.type)) {
    alertService.warning(t('settings.verification.errors.imageType'))
    return false
  }
  if (file.size > PROOF_IMAGE_MAX_BYTES) {
    alertService.warning(t('settings.verification.errors.imageSize'))
    return false
  }
  return true
}

const handleImageFile = async (file: File | undefined) => {
  if (!file || uploadingImage.value || formLocked.value) return
  if (!accessToken.value) {
    alertService.error(t('settings.verification.errors.sessionExpired'))
    return
  }
  if (imageLimitReached.value) {
    alertService.warning(t('settings.verification.errors.imageLimit', { count: maxImages.value }))
    return
  }
  if (!imageProofType.value) {
    fieldErrors.proofs = t('settings.verification.errors.imageTypeRequired')
    return
  }
  if (!validateImageFile(file)) return
  uploadingImage.value = true
  try {
    const response = await uploadProofImage(
      $api,
      accessToken.value,
      imageProofType.value,
      file
    )
    if (!isVerificationSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.uploadFailed'))
    }
    const image = normalizeProofImage(response.data)
    if (!image) throw new Error(t('settings.verification.errors.badImage'))
    if (view.value) {
      view.value = { ...view.value, images: [...view.value.images, image] }
    }
    setImagePreview(image.id, file)
    fieldErrors.proofs = ''
    alertService.success(t('settings.verification.toast.imageUploaded'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    uploadingImage.value = false
  }
}

const handleImageChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void handleImageFile(file)
}

const chooseImage = () => {
  if (formLocked.value || imageLimitReached.value) return
  imageInput.value?.click()
}

const removeImage = async (image: ProofImage) => {
  if (!accessToken.value || removingImageId.value !== null) return
  removingImageId.value = image.id
  try {
    const response = await deleteProofImage($api, accessToken.value, image.id)
    if (!isVerificationSuccess(response)) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.deleteFailed'))
    }
    if (view.value) {
      view.value = {
        ...view.value,
        images: view.value.images.filter(item => item.id !== image.id)
      }
    }
    revokeImagePreview(image.id)
    fieldErrors.proofs = ''
    alertService.success(t('settings.verification.toast.deleted'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    removingImageId.value = null
  }
}

const isHttpUrl = (value: string) => {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

const addLink = async () => {
  if (addingLink.value || formLocked.value || !view.value) return
  if (!accessToken.value) {
    alertService.error(t('settings.verification.errors.sessionExpired'))
    return
  }
  if (linkLimitReached.value) {
    alertService.warning(t('settings.verification.errors.linkLimit', { count: maxLinks.value }))
    return
  }
  const url = linkUrl.value.trim()
  if (!isHttpUrl(url)) {
    fieldErrors.link = t('settings.verification.errors.linkInvalid')
    return
  }
  if (!linkProofType.value) {
    fieldErrors.link = t('settings.verification.errors.linkTypeRequired')
    return
  }
  addingLink.value = true
  try {
    const response = await addProofLink($api, accessToken.value, {
      url,
      proofType: linkProofType.value
    })
    if (!isVerificationSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.addFailed'))
    }
    const link = normalizeProofLink(response.data)
    if (!link) throw new Error(t('settings.verification.errors.badImage'))
    if (view.value) {
      view.value = { ...view.value, links: [...view.value.links, link] }
    }
    linkUrl.value = ''
    fieldErrors.link = ''
    fieldErrors.proofs = ''
    alertService.success(t('settings.verification.toast.linkAdded'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    addingLink.value = false
  }
}

const removeLink = async (link: ProofLink) => {
  if (!accessToken.value || removingLinkId.value !== null) return
  removingLinkId.value = link.id
  try {
    const response = await deleteProofLink($api, accessToken.value, link.id)
    if (!isVerificationSuccess(response)) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.deleteFailed'))
    }
    if (view.value) {
      view.value = {
        ...view.value,
        links: view.value.links.filter(item => item.id !== link.id)
      }
    }
    fieldErrors.proofs = ''
    alertService.success(t('settings.verification.toast.deleted'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    removingLinkId.value = null
  }
}

const toggleInterestType = (code: string) => {
  if (formLocked.value) return
  const current = selectedInterestTypes.value
  if (current.includes(code)) {
    selectedInterestTypes.value = current.filter(item => item !== code)
    fieldErrors.interestTypes = ''
    return
  }
  if (current.length >= 3) {
    fieldErrors.interestTypes = t('settings.verification.errors.interestLimit')
    return
  }
  selectedInterestTypes.value = [...current, code]
  fieldErrors.interestTypes = ''
}

const validateForm = () => {
  resetFieldErrors()
  let valid = true
  if (selectedInterestTypes.value.length < 1 || selectedInterestTypes.value.length > 3) {
    fieldErrors.interestTypes = t('settings.verification.errors.interestRequired')
    valid = false
  }
  if (statementLength.value < 20 || statementLength.value > 1000) {
    fieldErrors.statement = t('settings.verification.errors.statementLength')
    valid = false
  }
  if (motivationLength.value < 10 || motivationLength.value > 500) {
    fieldErrors.motivation = t('settings.verification.errors.motivationLength')
    valid = false
  }
  if (!proofCount.value) {
    fieldErrors.proofs = t('settings.verification.errors.proofRequired')
    valid = false
  }
  if (!consented.value) {
    fieldErrors.consent = t('settings.verification.errors.consentRequired')
    valid = false
  }
  if (!valid) {
    alertService.warning(
      fieldErrors.interestTypes
      || fieldErrors.statement
      || fieldErrors.motivation
      || fieldErrors.proofs
      || fieldErrors.consent
      || t('settings.verification.errors.formInvalid')
    )
  }
  return valid
}

const handleSubmit = async () => {
  const current = view.value
  if (!current || submitting.value || formLocked.value || !accessToken.value) return
  if (!validateForm()) return
  submitting.value = true
  try {
    const response = await submitVerification($api, accessToken.value, {
      interestTypes: [...selectedInterestTypes.value],
      statement: statement.value.trim(),
      motivation: motivation.value.trim(),
      consent: true,
      consentVersion: current.consentVersion || verificationConfig.value?.consentVersion || ''
    })
    if (!isVerificationSuccess(response) || !response.data) {
      throw new Error(response.message || response.msg || t('settings.verification.errors.submitFailed'))
    }
    const next = normalizeVerificationStatusView(response.data)
    view.value = next
    editMode.value = false
    consented.value = false
    applyViewToForm(next)
    resetFieldErrors()
    pruneImagePreviews()
    alertService.success(t('settings.verification.toast.submitted'))
  } catch {
    // 全局 $api 已展示服务端错误。
  } finally {
    submitting.value = false
  }
}

const startEditing = () => {
  editMode.value = true
  resetFieldErrors()
  if (view.value) applyViewToForm(view.value)
  applyDefaultProofTypes()
}

const cancelEditing = () => {
  editMode.value = false
  linkUrl.value = ''
  consented.value = false
  resetFieldErrors()
  if (view.value) applyViewToForm(view.value)
}

onMounted(() => {
  if (!isLoggedIn.value) {
    redirectToLogin()
    return
  }
  void loadMyVerification()
})

watch(isLoggedIn, (loggedIn) => {
  if (!loggedIn) {
    redirectToLogin()
    return
  }
  void loadMyVerification()
})

onBeforeUnmount(() => {
  for (const url of Object.values(imagePreviews.value)) URL.revokeObjectURL(url)
  imagePreviews.value = {}
})
</script>

<!-- eslint-disable better-tailwindcss/no-unknown-classes -->
<template>
  <main class="settings-shell">
    <div class="settings-shell-layout">
      <SettingsNav />
      <section class="verification-card settings-shell-content">
        <header class="verification-header">
          <p>Community</p>
          <h1>{{ t('settings.verification.title') }}</h1>
          <span>{{ t('settings.verification.lead') }}</span>
        </header>

        <!-- 未开启同好认证：只保留说明卡片与隐私说明，不渲染表单、不请求其它接口 -->
        <section
          v-if="!loading && !verificationEnabled"
          class="verification-notice"
          aria-labelledby="verification-disabled-title"
        >
          <ShieldOff :size="20" />
          <div>
            <h2 id="verification-disabled-title">
              {{ t('settings.verification.disabled.title') }}
            </h2>
            <p>{{ t('settings.verification.disabled.lead') }}</p>
            <p>{{ t('settings.verification.disabled.note') }}</p>
          </div>
        </section>

        <div
          v-if="loading"
          class="verification-loading"
          role="status"
          aria-live="polite"
        >
          <span class="nn-skeleton verification-skeleton-line" />
          <span class="nn-skeleton verification-skeleton-block" />
        </div>

        <section
          v-else-if="loadError"
          class="verification-notice is-error"
          role="alert"
        >
          <ShieldAlert :size="20" />
          <div>
            <h2>{{ t('settings.verification.loadFailed.title') }}</h2>
            <p>{{ loadError }}</p>
          </div>
          <button
            type="button"
            class="verification-ghost-btn"
            @click="loadMyVerification()"
          >
            <RefreshCw :size="15" />
            {{ t('common.reload') }}
          </button>
        </section>

        <template v-else-if="verificationEnabled">
          <section
            class="verification-panel"
            aria-labelledby="verification-intro-title"
          >
            <header class="verification-panel-head">
              <span class="verification-panel-icon">
                <Users :size="20" />
              </span>
              <div class="verification-panel-copy">
                <h2 id="verification-intro-title">
                  {{ t('settings.verification.intro.title') }}
                </h2>
                <p>{{ t('settings.verification.intro.lead') }}</p>
              </div>
            </header>
            <ul class="verification-points">
              <li>
                <Check :size="15" />
                {{ t('settings.verification.intro.interest') }}
              </li>
              <li>
                <Check :size="15" />
                {{ t('settings.verification.intro.proof') }}
              </li>
              <li>
                <Check :size="15" />
                {{ t('settings.verification.intro.noIdentity') }}
              </li>
              <li>
                <Check :size="15" />
                {{ t('settings.verification.intro.reviewOnly') }}
              </li>
            </ul>
          </section>

          <section
            v-if="isPending"
            class="verification-panel"
            aria-labelledby="verification-pending-title"
          >
            <header class="verification-panel-head">
              <span class="verification-panel-icon is-pending">
                <Clock3 :size="20" />
              </span>
              <div class="verification-panel-copy">
                <h2 id="verification-pending-title">
                  {{ t('settings.verification.status.pendingTitle') }}
                </h2>
                <p>{{ t('settings.verification.status.pendingLead') }}</p>
              </div>
              <span class="verification-status-chip">{{ statusLabel }}</span>
            </header>
            <dl class="verification-facts">
              <div>
                <dt>{{ t('settings.verification.facts.submittedAt') }}</dt>
                <dd>{{ formatVerificationTime(view?.submittedAt) }}</dd>
              </div>
              <div>
                <dt>{{ t('settings.verification.facts.interestTypes') }}</dt>
                <dd>{{ interestTypeText }}</dd>
              </div>
              <div>
                <dt>{{ t('settings.verification.facts.proofs') }}</dt>
                <dd>{{ t('settings.verification.facts.proofCount', { count: proofCount }) }}</dd>
              </div>
              <div>
                <dt>{{ t('settings.verification.facts.submissionCount') }}</dt>
                <dd>{{ t('settings.verification.facts.submissionTimes', { count: view?.submissionCount ?? 0 }) }}</dd>
              </div>
            </dl>
          </section>

          <section
            v-else-if="isApproved"
            class="verification-panel"
            aria-labelledby="verification-approved-title"
          >
            <header class="verification-panel-head">
              <span class="verification-panel-icon is-approved">
                <ShieldCheck :size="20" />
              </span>
              <div class="verification-panel-copy">
                <h2 id="verification-approved-title">
                  {{ t('settings.verification.status.approvedTitle') }}
                </h2>
                <p>{{ t('settings.verification.status.approvedLead') }}</p>
              </div>
              <span class="verification-status-chip is-approved">{{ statusLabel }}</span>
            </header>
            <div class="verification-badge-preview">
              <span class="verification-badge">
                <ShieldCheck :size="15" />
                {{ t('settings.verification.status.approvedBadge') }}
              </span>
              <small>{{ t('settings.verification.status.approvedBadgeHint') }}</small>
            </div>
            <dl class="verification-facts">
              <div>
                <dt>{{ t('settings.verification.facts.reviewedAt') }}</dt>
                <dd>{{ formatVerificationTime(view?.reviewedAt) }}</dd>
              </div>
              <div>
                <dt>{{ t('settings.verification.facts.reviewer') }}</dt>
                <dd>{{ view?.reviewerName || '—' }}</dd>
              </div>
              <div>
                <dt>{{ t('settings.verification.facts.interestTypes') }}</dt>
                <dd>{{ interestTypeText }}</dd>
              </div>
            </dl>
            <div class="verification-approved-actions">
              <p>
                <LockKeyhole :size="15" />
                {{ t('settings.verification.status.reviewerOnly') }}
              </p>
              <button
                v-if="!editMode"
                type="button"
                class="verification-ghost-btn"
                @click="startEditing"
              >
                {{ t('settings.verification.status.edit') }}
              </button>
              <button
                v-else
                type="button"
                class="verification-ghost-btn"
                @click="cancelEditing"
              >
                {{ t('settings.verification.status.collapse') }}
              </button>
            </div>
            <p class="verification-approved-note">
              {{ t('settings.verification.status.approvedNote') }}
            </p>
          </section>

          <section
            v-else-if="isUnknownStatus"
            class="verification-notice"
            aria-labelledby="verification-unknown-title"
          >
            <ShieldAlert :size="20" />
            <div>
              <h2 id="verification-unknown-title">
                {{ t('settings.verification.status.unsupportedTitle', { status: statusLabel }) }}
              </h2>
              <p>{{ t('settings.verification.status.unsupportedLead') }}</p>
            </div>
          </section>

          <section
            v-if="showForm"
            class="verification-panel"
            aria-labelledby="verification-form-title"
          >
            <header class="verification-panel-head">
              <span class="verification-panel-icon">
                <ImageUp :size="20" />
              </span>
              <div class="verification-panel-copy">
                <h2 id="verification-form-title">
                  {{ formTitle }}
                </h2>
                <p>{{ formSubtitle }}</p>
              </div>
              <span class="verification-status-chip">{{ statusLabel }}</span>
            </header>

            <div
              v-if="isRejected"
              class="verification-reject-note"
              role="alert"
            >
              <ShieldAlert :size="17" />
              <div>
                <strong>{{ view?.statusLabel || t('settings.verification.form.rejectFallbackTitle') }}</strong>
                <p>
                  {{ view?.reviewNote || (view?.status === 'RESUBMISSION_REQUIRED'
                    ? t('settings.verification.form.rejectResubmitLead')
                    : t('settings.verification.form.rejectLead')) }}
                </p>
              </div>
            </div>

            <form
              class="verification-form"
              novalidate
              @submit.prevent="handleSubmit"
            >
              <div class="verification-field">
                <span class="verification-field-label"><Users :size="15" />{{ t('settings.verification.form.interestTypes') }}</span>
                <div class="verification-chips">
                  <button
                    v-for="option in interestOptions"
                    :key="option.code"
                    type="button"
                    class="verification-chip"
                    :class="{ 'is-active': selectedInterestTypes.includes(option.code) }"
                    :aria-pressed="selectedInterestTypes.includes(option.code)"
                    :disabled="formLocked || submitting"
                    @click="toggleInterestType(option.code)"
                  >
                    <Check
                      v-if="selectedInterestTypes.includes(option.code)"
                      :size="14"
                    />
                    {{ option.label }}
                  </button>
                </div>
                <small
                  v-if="fieldErrors.interestTypes"
                  class="verification-field-error"
                >{{ fieldErrors.interestTypes }}</small>
                <small
                  v-else
                  class="verification-field-hint"
                >{{ t('settings.verification.form.interestHint', { count: selectedInterestTypes.length }) }}</small>
              </div>

              <label
                for="verification-statement"
                class="verification-field"
              >
                <span class="verification-field-label"><MessageCircle :size="15" />{{ t('settings.verification.form.statement') }}</span>
                <textarea
                  id="verification-statement"
                  v-model="statement"
                  class="verification-textarea"
                  rows="5"
                  maxlength="1000"
                  :placeholder="t('settings.verification.form.statementPlaceholder')"
                  :disabled="formLocked || submitting"
                />
                <small
                  v-if="fieldErrors.statement"
                  class="verification-field-error"
                >{{ fieldErrors.statement }}</small>
                <small
                  v-else
                  class="verification-field-hint"
                >{{ t('settings.verification.form.statementHint', { length: statementLength }) }}</small>
              </label>

              <label
                for="verification-motivation"
                class="verification-field"
              >
                <span class="verification-field-label"><ShieldCheck :size="15" />{{ t('settings.verification.form.motivation') }}</span>
                <textarea
                  id="verification-motivation"
                  v-model="motivation"
                  class="verification-textarea"
                  rows="3"
                  maxlength="500"
                  :placeholder="t('settings.verification.form.motivationPlaceholder')"
                  :disabled="formLocked || submitting"
                />
                <small
                  v-if="fieldErrors.motivation"
                  class="verification-field-error"
                >{{ fieldErrors.motivation }}</small>
                <small
                  v-else
                  class="verification-field-hint"
                >{{ t('settings.verification.form.motivationHint', { length: motivationLength }) }}</small>
              </label>

              <div class="verification-field">
                <span class="verification-field-label"><ImageUp :size="15" />{{ t('settings.verification.form.imageTitle') }}</span>
                <p class="verification-proof-tip">
                  <ShieldCheck :size="14" />
                  {{ t('settings.verification.form.imageTip') }}
                </p>
                <div class="verification-proof-toolbar">
                  <label
                    for="verification-image-proof-type"
                    class="verification-inline-field"
                  >
                    <span>{{ t('settings.verification.form.proofType') }}</span>
                    <select
                      id="verification-image-proof-type"
                      v-model="imageProofType"
                      class="verification-input"
                      :disabled="formLocked || submitting || !proofOptions.length"
                    >
                      <option
                        value=""
                        disabled
                      >
                        {{ t('settings.verification.form.proofTypePlaceholder') }}
                      </option>
                      <option
                        v-for="option in imageProofOptions"
                        :key="option.code"
                        :value="option.code"
                      >
                        {{ option.label }}
                      </option>
                    </select>
                  </label>
                  <input
                    ref="imageInput"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    hidden
                    @change="handleImageChange"
                  >
                  <button
                    type="button"
                    class="verification-ghost-btn"
                    :disabled="formLocked
                      || submitting
                      || uploadingImage
                      || imageLimitReached
                      || !proofOptions.length"
                    @click="chooseImage"
                  >
                    <Plus :size="15" />
                    {{ uploadingImage
                      ? t('settings.verification.form.uploading')
                      : imageLimitReached
                        ? t('settings.verification.form.limitReached')
                        : t('settings.verification.form.uploadImage') }}
                  </button>
                  <span class="verification-proof-count">{{ images.length }} / {{ maxImages }}</span>
                </div>

                <ul
                  v-if="images.length"
                  class="verification-proof-list"
                >
                  <li
                    v-for="image in images"
                    :key="image.id"
                    class="verification-proof-item"
                  >
                    <span class="verification-proof-thumb">
                      <img
                        v-if="imagePreviews[image.id]"
                        :src="imagePreviews[image.id]"
                        :alt="t('settings.verification.form.imageAlt')"
                      >
                      <ImageUp
                        v-else
                        :size="18"
                      />
                    </span>
                    <span class="verification-proof-copy">
                      <strong>{{ image.proofTypeLabel || t('settings.verification.form.imageTitle') }}</strong>
                      <small>
                        {{ t('settings.verification.form.uploaded') }}{{ imagePreviews[image.id]
                          ? ` · ${t('settings.verification.form.localPreview')}`
                          : '' }} ·
                        {{ formatVerificationTime(image.uploadedAt) }}
                      </small>
                    </span>
                    <button
                      type="button"
                      class="verification-danger-btn"
                      :disabled="formLocked || submitting || removingImageId !== null"
                      @click="removeImage(image)"
                    >
                      <Trash2 :size="14" />
                      {{ t('common.delete') }}
                    </button>
                  </li>
                </ul>
                <p
                  v-else
                  class="verification-empty-hint"
                >
                  {{ t('settings.verification.form.emptyImages') }}
                </p>
              </div>

              <div class="verification-field">
                <span class="verification-field-label"><Link2 :size="15" />{{ t('settings.verification.form.linkTitle') }}</span>
                <div class="verification-proof-toolbar">
                  <input
                    v-model="linkUrl"
                    type="url"
                    class="verification-input"
                    maxlength="500"
                    placeholder="https://example.com/@me"
                    :aria-label="t('settings.verification.form.linkAria')"
                    :disabled="formLocked || submitting"
                  >
                  <label
                    for="verification-link-proof-type"
                    class="verification-inline-field"
                  >
                    <span>{{ t('settings.verification.form.proofType') }}</span>
                    <select
                      id="verification-link-proof-type"
                      v-model="linkProofType"
                      class="verification-input"
                      :disabled="formLocked || submitting || !proofOptions.length"
                    >
                      <option
                        value=""
                        disabled
                      >
                        {{ t('settings.verification.form.proofTypePlaceholder') }}
                      </option>
                      <option
                        v-for="option in linkProofOptions"
                        :key="option.code"
                        :value="option.code"
                      >
                        {{ option.label }}
                      </option>
                    </select>
                  </label>
                  <button
                    type="button"
                    class="verification-ghost-btn"
                    :disabled="formLocked
                      || submitting
                      || addingLink
                      || linkLimitReached
                      || !proofOptions.length"
                    @click="addLink"
                  >
                    <Plus :size="15" />
                    {{ addingLink
                      ? t('settings.verification.form.adding')
                      : linkLimitReached
                        ? t('settings.verification.form.limitReached')
                        : t('settings.verification.form.addLink') }}
                  </button>
                  <span class="verification-proof-count">{{ links.length }} / {{ maxLinks }}</span>
                </div>
                <small
                  v-if="fieldErrors.link"
                  class="verification-field-error"
                >{{ fieldErrors.link }}</small>

                <ul
                  v-if="links.length"
                  class="verification-proof-list"
                >
                  <li
                    v-for="link in links"
                    :key="link.id"
                    class="verification-proof-item"
                  >
                    <span class="verification-proof-copy">
                      <a
                        :href="link.url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="verification-proof-link"
                      >
                        <ExternalLink :size="13" />
                        {{ link.url }}
                      </a>
                      <small>{{ link.proofTypeLabel || t('settings.verification.form.linkLabel') }} · {{ formatVerificationTime(link.createdAt) }}</small>
                    </span>
                    <button
                      type="button"
                      class="verification-danger-btn"
                      :disabled="formLocked || submitting || removingLinkId !== null"
                      @click="removeLink(link)"
                    >
                      <Trash2 :size="14" />
                      {{ t('common.delete') }}
                    </button>
                  </li>
                </ul>
                <p
                  v-else
                  class="verification-empty-hint"
                >
                  {{ t('settings.verification.form.emptyLinks') }}
                </p>

                <small
                  v-if="fieldErrors.proofs"
                  class="verification-field-error"
                >{{ fieldErrors.proofs }}</small>
                <small
                  v-else
                  class="verification-field-hint"
                >{{ t('settings.verification.form.proofsHint', { count: proofCount }) }}</small>
              </div>

              <label class="verification-consent">
                <input
                  v-model="consented"
                  type="checkbox"
                  :disabled="formLocked || submitting"
                >
                <span>{{ t('settings.verification.form.consent') }}</span>
              </label>
              <small
                v-if="fieldErrors.consent"
                class="verification-field-error"
              >{{ fieldErrors.consent }}</small>

              <div class="verification-form-actions">
                <p v-if="submitBlockedHint">
                  <ShieldAlert :size="15" />
                  {{ submitBlockedHint }}
                </p>
                <span v-else />
                <button
                  type="submit"
                  class="verification-primary-btn"
                  :disabled="submitting || formLocked || proofBusy || !canPressSubmit"
                >
                  <Save :size="16" />
                  {{ submitLabel }}
                </button>
              </div>
            </form>
          </section>
        </template>

        <section
          class="verification-privacy"
          aria-labelledby="verification-privacy-title"
        >
          <h2 id="verification-privacy-title">
            <LockKeyhole :size="16" />
            {{ t('settings.verification.privacy.title') }}
          </h2>
          <ul>
            <li>{{ t('settings.verification.privacy.reviewerOnly') }}</li>
            <li>{{ t('settings.verification.privacy.noSensitive') }}</li>
            <li>{{ t('settings.verification.privacy.purposeOnly') }}</li>
          </ul>
        </section>
      </section>
    </div>
  </main>
</template>

<style scoped>
.verification-card {
  min-width: 0;
}

.verification-header {
  padding-bottom: 1.25rem;
  border-bottom: 1px solid var(--nn-line);
}

.verification-header p {
  margin: 0 0 0.35rem;
  color: var(--nn-sky);
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.verification-header h1 {
  margin: 0;
  color: var(--nn-text);
  font-size: clamp(1.75rem, 3vw, 2rem);
  font-weight: 650;
  line-height: 1.2;
}

.verification-header span {
  display: block;
  margin-top: 0.35rem;
  color: var(--nn-text-muted);
  font-size: 0.94rem;
  line-height: 1.65;
}

.verification-loading {
  display: grid;
  gap: 0.75rem;
  margin-top: 1.25rem;
}

.verification-skeleton-line {
  width: 42%;
  height: 18px;
}

.verification-skeleton-block {
  height: 168px;
}

.verification-notice {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  margin-top: 1.25rem;
  padding: 1rem 1.15rem;
  color: var(--nn-text-soft);
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.verification-notice > svg {
  flex: 0 0 auto;
  margin-top: 0.1rem;
  color: var(--nn-sky);
}

.verification-notice.is-error > svg {
  color: var(--nn-danger);
}

.verification-notice > div {
  min-width: 0;
  flex: 1 1 auto;
}

.verification-notice h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 0.96rem;
  font-weight: 600;
}

.verification-notice p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.8rem;
  line-height: 1.6;
}

.verification-panel {
  display: grid;
  gap: 1rem;
  margin-top: 1.25rem;
  padding: 1.15rem;
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.verification-panel-head {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.9rem;
}

.verification-panel-icon {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 11px;
  place-items: center;
}

.verification-panel-icon.is-pending {
  color: var(--nn-sky);
}

.verification-panel-icon.is-approved {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 16%);
}

.verification-panel-copy {
  min-width: 0;
}

.verification-panel-copy h2 {
  margin: 0;
  color: var(--nn-text);
  font-size: 1rem;
  font-weight: 600;
}

.verification-panel-copy p {
  margin: 0.35rem 0 0;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.6;
}

.verification-status-chip {
  flex: 0 0 auto;
  padding: 0.28rem 0.6rem;
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  font-weight: 600;
  white-space: nowrap;
  background: var(--nn-surface-hover);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
}

.verification-status-chip.is-approved {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 12%);
  border-color: var(--nn-line-sky);
}

.verification-points {
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 0.9rem 0 0;
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  line-height: 1.6;
  list-style: none;
  border-top: 1px solid var(--nn-line);
}

.verification-points li {
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
}

.verification-points svg {
  flex: 0 0 auto;
  margin-top: 0.15rem;
  color: var(--nn-sky);
}

.verification-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 0.6rem 1rem;
  margin: 0;
  padding-top: 0.9rem;
  border-top: 1px solid var(--nn-line);
}

.verification-facts div {
  display: grid;
  gap: 0.2rem;
  min-width: 0;
}

.verification-facts dt {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
}

.verification-facts dd {
  margin: 0;
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.86rem;
  font-weight: 600;
  text-overflow: ellipsis;
}

.verification-badge-preview {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.verification-badge-preview small {
  color: var(--nn-text-muted);
  font-size: 0.74rem;
}

.verification-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.22rem 0.6rem;
  color: var(--nn-sky);
  font-size: 0.76rem;
  font-weight: 650;
  white-space: nowrap;
  background: rgb(91 206 250 / 14%);
  border: 1px solid var(--nn-line-sky);
  border-radius: 999px;
}

.verification-reject-note {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.85rem 1rem;
  color: #fecaca;
  background: rgb(248 113 113 / 10%);
  border: 1px solid rgb(248 113 113 / 32%);
  border-radius: 12px;
}

.verification-reject-note > svg {
  flex: 0 0 auto;
  margin-top: 0.1rem;
  color: var(--nn-danger);
}

.verification-reject-note strong {
  display: block;
  font-size: 0.84rem;
}

.verification-reject-note p {
  margin: 0.25rem 0 0;
  font-size: 0.78rem;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.verification-form {
  display: grid;
  gap: 1rem;
}

.verification-field {
  display: grid;
  gap: 0.45rem;
}

.verification-field-label {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--nn-text-soft);
  font-size: 0.82rem;
  font-weight: 600;
}

.verification-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.verification-chip {
  display: inline-flex;
  min-height: 34px;
  align-items: center;
  gap: 0.3rem;
  padding: 0 0.75rem;
  color: var(--nn-text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: 999px;
  transition:
    color 0.16s ease,
    background-color 0.16s ease,
    border-color 0.16s ease;
}

.verification-chip:hover:not(:disabled) {
  color: var(--nn-text);
  border-color: var(--nn-line-sky);
}

.verification-chip.is-active {
  color: var(--nn-sky);
  background: rgb(91 206 250 / 14%);
  border-color: var(--nn-line-sky);
}

.verification-chip:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.verification-chip:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.verification-input {
  width: 100%;
  min-width: 0;
  height: 42px;
  padding: 0 0.85rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.86rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.verification-textarea {
  width: 100%;
  min-height: 96px;
  padding: 0.7rem 0.85rem;
  color: var(--nn-text);
  font: inherit;
  font-size: 0.88rem;
  line-height: 1.65;
  resize: vertical;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
  outline: none;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.verification-input:focus,
.verification-textarea:focus {
  border-color: var(--nn-sky);
  box-shadow: 0 0 0 3px rgb(91 206 250 / 24%);
}

.verification-input:disabled,
.verification-textarea:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.verification-field-hint {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.5;
}

.verification-field-error {
  color: var(--nn-danger);
  font-size: 0.72rem;
  line-height: 1.5;
}

.verification-empty-hint {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.6;
}

.verification-proof-tip {
  display: inline-flex;
  align-items: flex-start;
  gap: 0.35rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.6;
}

.verification-proof-tip svg {
  flex: 0 0 auto;
  margin-top: 0.15rem;
  color: var(--nn-sky);
}

.verification-proof-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.verification-proof-toolbar .verification-input {
  width: auto;
  min-width: 160px;
  flex: 1 1 200px;
}

.verification-inline-field {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  white-space: nowrap;
}

.verification-inline-field .verification-input {
  width: auto;
  min-width: 150px;
  flex: 0 1 auto;
}

.verification-proof-count {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  white-space: nowrap;
}

.verification-proof-list {
  display: grid;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.verification-proof-item {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.6rem 0.7rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.verification-proof-thumb {
  display: grid;
  width: 54px;
  height: 54px;
  flex: 0 0 auto;
  overflow: hidden;
  color: var(--nn-text-muted);
  background: var(--nn-card);
  border: 1px solid var(--nn-line);
  border-radius: 10px;
  place-items: center;
}

.verification-proof-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.verification-proof-copy {
  display: grid;
  min-width: 0;
  flex: 1 1 auto;
  gap: 0.2rem;
}

.verification-proof-copy strong {
  overflow: hidden;
  color: var(--nn-text);
  font-size: 0.82rem;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.verification-proof-copy small {
  color: var(--nn-text-muted);
  font-size: 0.72rem;
  line-height: 1.5;
}

.verification-proof-link {
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 0.3rem;
  overflow: hidden;
  color: var(--nn-sky);
  font-size: 0.8rem;
  font-weight: 600;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.verification-proof-link:hover {
  color: var(--nn-text);
  text-decoration: underline;
}

.verification-proof-link svg {
  flex: 0 0 auto;
}

.verification-consent {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  padding: 0.85rem 1rem;
  color: var(--nn-text-soft);
  font-size: 0.8rem;
  line-height: 1.6;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.verification-consent input {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  margin-top: 0.15rem;
  accent-color: var(--nn-sky);
}

.verification-form-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--nn-line);
}

.verification-form-actions p {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
}

.verification-approved-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 0.9rem;
  border-top: 1px solid var(--nn-line);
}

.verification-approved-actions p {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.76rem;
  line-height: 1.55;
}

.verification-approved-note {
  margin: 0;
  color: var(--nn-text-muted);
  font-size: 0.74rem;
  line-height: 1.6;
}

.verification-ghost-btn,
.verification-danger-btn,
.verification-primary-btn {
  display: inline-flex;
  min-height: 36px;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0 0.8rem;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  border-radius: 9px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    opacity 0.16s ease;
}

.verification-ghost-btn {
  color: var(--nn-sky);
  background: transparent;
  border: 1px solid var(--nn-line-sky);
}

.verification-ghost-btn:hover:not(:disabled) {
  background: rgb(91 206 250 / 12%);
}

.verification-danger-btn {
  flex: 0 0 auto;
  color: #fecaca;
  background: rgb(248 113 113 / 12%);
  border: 1px solid rgb(248 113 113 / 42%);
}

.verification-primary-btn {
  min-width: 132px;
  height: 42px;
  padding: 0 1rem;
  color: var(--nn-text);
  background: var(--nn-surface-hover);
  border: 1px solid var(--nn-line-sky);
}

.verification-primary-btn:hover:not(:disabled) {
  background: rgb(91 206 250 / 16%);
}

.verification-ghost-btn:focus-visible,
.verification-danger-btn:focus-visible,
.verification-primary-btn:focus-visible,
.verification-input:focus-visible,
.verification-textarea:focus-visible {
  outline: 2px solid var(--nn-sky);
  outline-offset: 2px;
}

.verification-ghost-btn:disabled,
.verification-danger-btn:disabled,
.verification-primary-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

.verification-privacy {
  margin-top: 0.75rem;
  padding: 1.15rem;
  background: var(--nn-surface);
  border: 1px solid var(--nn-line);
  border-radius: var(--nn-radius-md);
}

.verification-privacy h2 {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  color: var(--nn-text);
  font-size: 0.92rem;
  font-weight: 600;
}

.verification-privacy ul {
  display: grid;
  gap: 0.4rem;
  margin: 0.7rem 0 0;
  padding-left: 1.1rem;
  color: var(--nn-text-muted);
  font-size: 0.78rem;
  line-height: 1.65;
}

.verification-privacy li {
  list-style: disc;
}

@media (max-width: 900px) {
  .verification-panel-head {
    grid-template-columns: 38px minmax(0, 1fr);
  }

  .verification-panel-head .verification-status-chip {
    grid-column: 2;
    justify-self: start;
  }

  .verification-form-actions,
  .verification-approved-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .verification-primary-btn {
    width: 100%;
  }

  .verification-proof-item {
    flex-wrap: wrap;
  }

  .verification-proof-copy {
    flex: 1 1 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .verification-input,
  .verification-textarea,
  .verification-chip,
  .verification-switch-track,
  .verification-switch-thumb,
  .verification-ghost-btn,
  .verification-danger-btn,
  .verification-primary-btn {
    transition: none;
  }
}
</style>
