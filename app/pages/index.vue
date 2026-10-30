<script setup lang="ts">
import { useSystemConfig } from '~/api/system'
import { submitVoteRequest, useVoteStatistics } from '~/api/vote'

const toast = useToast()

// 两个请求并行执行，水合时复用 Nuxt payload。
const [
  { data: systemConfig, status: configStatus, refresh: refreshConfig },
  { data: stats, status: statsStatus, error: statsError, refresh: refreshStats }
] = await Promise.all([useSystemConfig(), useVoteStatistics()])
const statsFailure = computed(() => {
  if (statsError.value) return '统计加载失败，请稍后重试'
  if (stats.value && !['0', '200'].includes(String(stats.value.code))) {
    return stats.value.message || stats.value.msg || '统计加载失败'
  }
  if (statsStatus.value === 'success' && !stats.value?.data) return '统计接口未返回数据'
  return ''
})

// 投票状态
const loading = ref(false)
const userVote = computed(() => statsFailure.value ? null : stats.value?.data?.userVote)
const voted = computed(() => !!userVote.value)
const showOpinionInput = ref(false)
const isConfirming = ref(false)
const currentVoteType = ref<number | null>(null)
const opinion = ref('')
const turnstileToken = ref('')

const handleVoteClick = (voteType: number) => {
  if (voted.value) {
    toast.add({ title: '您已经投过票了', color: 'warning' })
    return
  }
  currentVoteType.value = voteType
  opinion.value = ''
  turnstileToken.value = ''
  showOpinionInput.value = true
}

const cancelVote = () => {
  showOpinionInput.value = false
  currentVoteType.value = null
  turnstileToken.value = ''
}

const startConfirm = () => {
  if (!turnstileToken.value) {
    toast.add({ title: '请先完成安全验证', color: 'warning' })
    return
  }
  isConfirming.value = true
}

const cancelConfirm = () => {
  isConfirming.value = false
}

const submitVote = async () => {
  if (loading.value || currentVoteType.value === null) return
  if (!turnstileToken.value) {
    toast.add({ title: '验证令牌已过期，请重试', color: 'error' })
    isConfirming.value = false
    return
  }

  loading.value = true
  try {
    const res = await submitVoteRequest(currentVoteType.value, opinion.value, turnstileToken.value)
    
    if (['0', '200'].includes(String(res.code))) {
      toast.add({ title: '投票成功', color: 'success' })
      showOpinionInput.value = false
      isConfirming.value = false
      if (res.data) {
        stats.value = res
      }
    } else {
      toast.add({ title: res.message || '投票失败', color: 'error' })
      isConfirming.value = false
      // 失败后重置验证由 NuxtTurnstile 自动或手动处理
      turnstileToken.value = ''
    }
  } catch (err: any) {
    const msg = err.data?.message || err.data?.msg || '服务器连接失败'
    toast.add({ title: msg, color: 'error' })
    isConfirming.value = false
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="relative min-h-screen">
    <!-- First Screen (Background + Hero) -->
    <div class="relative min-h-screen overflow-hidden">
      <!-- Background Image -->
      <div 
        class="absolute inset-0 bg-cover bg-center bg-no-repeat bg-image-animate" 
        style="background-image: url('https://s3.mcgo.api.ernai.net/pictures/web/contexts/bluearchive/125245434_p0.webp')"
      >
        <!-- Black Mask -->
        <div class="absolute inset-0 bg-black/25"></div>
      </div>

      <HomeBanner :image-urls="systemConfig.homeBannerUrls" />

      <!-- Hero Content -->
      <UPageHero
        title="男娘网 Web项目"
        align="center"
        :links="[{
          label: voted ? '查看投票详情' : '立即参与投票',
          to: '#vote',
          icon: voted ? 'i-lucide-check-circle' : 'i-lucide-arrow-down',
          size: 'xl'
        }]"
        class="min-h-screen flex items-center relative z-10"
      >
        <template #description>
          <div class="mt-6 px-6 py-4 bg-black/20 backdrop-blur-md rounded-2xl border border-white/10 max-w-3xl mx-auto">
            <p class="text-xl md:text-2xl font-semibold text-white drop-shadow-md leading-relaxed">
              拿这个域名来创立一个男娘网，覆盖有地图可以看男娘地区分布等，有投票人数多就开始做这个项目
            </p>
          </div>
        </template>
      </UPageHero>
    </div>

    <CountyMap />

    <!-- Voting Section -->
    <UPageSection
      id="vote"
      title="项目意向投票"
      description="您的每一票都决定了这个项目是否启动"
      align="center"
      class="py-24 bg-gray-50 dark:bg-gray-900"
    >
      <div class="w-full max-w-md mx-auto space-y-6">
        <UCard class="overflow-hidden w-full">
          <template #header>
            <div class="h-8 flex items-center justify-center overflow-hidden">
              <Transition name="title-fade" mode="out-in">
                <h3 :key="voted ? 'v' : (isConfirming ? 'c' : (showOpinionInput ? 'o' : 'q'))" class="text-xl font-bold text-center w-full">
                  {{ voted ? '您的投票记录' : (isConfirming ? '操作确认' : (showOpinionInput ? '填写意见' : '你支持这个项目吗？')) }}
                </h3>
              </Transition>
            </div>
          </template>
          
          <div class="relative min-h-[220px] w-full flex items-center justify-center px-2">
            <Transition name="content-fade" mode="out-in">
              <!-- 已投票展示 -->
              <div v-if="userVote" key="voted" class="space-y-6 w-full">
                <div class="flex items-center justify-center gap-3 py-4">
                  <UBadge 
                    :color="userVote.voteType === 1 ? 'primary' : 'error'"
                    variant="subtle" 
                    size="lg"
                    class="px-4 py-2 text-lg"
                  >
                    <UIcon :name="userVote.voteType === 1 ? 'i-lucide-thumbs-up' : 'i-lucide-thumbs-down'" class="mr-2" />
                    {{ userVote.voteType === 1 ? '我已赞同' : '我不赞同' }}
                  </UBadge>
                </div>
                
                <div v-if="userVote.opinion" class="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg italic text-gray-600 dark:text-gray-300 relative">
                  <UIcon name="i-lucide-quote" class="absolute -top-2 -left-2 text-gray-300 opacity-50 text-2xl" />
                  “{{ userVote.opinion }}”
                </div>
                
                <p class="text-xs text-center text-gray-400">
                  投票时间：{{ userVote.createTime }}
                </p>
              </div>

              <!-- 二次确认状态 -->
              <div v-else-if="isConfirming" key="confirming" class="space-y-6 w-full py-4 text-center animate-in zoom-in duration-300">
                <div class="flex flex-col items-center gap-4">
                  <div class="w-16 h-16 bg-warning/10 rounded-full flex items-center justify-center">
                    <UIcon name="i-lucide-alert-triangle" class="text-4xl text-warning" />
                  </div>
                  <div class="space-y-2">
                    <p class="text-lg font-bold text-gray-800 dark:text-white">您只能投票一次</p>
                    <p class="text-sm text-gray-500 px-4">提交后将无法修改您的选择，确定要继续吗？</p>
                  </div>
                </div>
                
                <div class="flex gap-4 w-full pt-4">
                  <UButton
                    class="flex-1 justify-center"
                    size="xl"
                    color="neutral"
                    variant="ghost"
                    label="取消"
                    @click="cancelConfirm"
                  />
                  <UButton
                    class="flex-1 justify-center"
                    size="xl"
                    color="primary"
                    label="确定提交"
                    :loading="loading"
                    @click="submitVote"
                  />
                </div>
              </div>

              <!-- 未投票：意见输入状态 -->
              <div v-else-if="showOpinionInput" key="opinion" class="space-y-6 w-full py-2">
                <UFormGroup :label="currentVoteType === 1 ? '您对项目的发展有什么建议吗？' : '能告诉我们您不赞同的原因吗？'" class="w-full">
                  <UTextarea
                    v-model="opinion"
                    :placeholder="currentVoteType === 1 ? '请输入您的发展建议...' : '请输入您的反馈原因...'"
                    autofocus
                    :rows="4"
                    class="w-full mt-2"
                  />
                </UFormGroup>

                <!-- Cloudflare Turnstile Widget -->
                <div class="flex justify-center py-2 min-h-[65px]">
                  <NuxtTurnstile
                    v-if="systemConfig.turnstileSiteKey"
                    :key="systemConfig.turnstileSiteKey"
                    v-model="turnstileToken"
                    :site-key="systemConfig.turnstileSiteKey"
                    :options="{ theme: 'light' }"
                  />
                  <div v-else class="space-y-2 text-center">
                    <p role="status" class="text-sm text-gray-500">
                      {{ configStatus === 'pending' ? '正在加载安全验证配置…' : '安全验证配置暂不可用，请重试' }}
                    </p>
                    <UButton
                      label="重新加载配置"
                      variant="soft"
                      :loading="configStatus === 'pending'"
                      @click="refreshConfig()"
                    />
                  </div>
                </div>
                
                <div class="flex gap-4 w-full pt-5">
                  <UButton
                    class="flex-1 justify-center"
                    size="xl"
                    color="neutral"
                    variant="ghost"
                    label="返回"
                    @click="cancelVote"
                  />
                  <UButton
                    class="flex-1 justify-center"
                    size="xl"
                    :color="currentVoteType === 1 ? 'primary' : 'error'"
                    :label="currentVoteType === 1 ? '提交支持' : '提交反馈'"
                    :loading="loading"
                    @click="startConfirm"
                  />
                </div>
              </div>

              <!-- 未投票：初始按钮状态 -->
              <div v-else key="buttons" class="space-y-4 w-full">
                <UButton
                  block
                  size="xl"
                  color="primary"
                  variant="solid"
                  label="强烈支持，搞快点！"
                  icon="i-lucide-thumbs-up"
                  @click="handleVoteClick(1)"
                />
                <UButton
                  block
                  size="xl"
                  color="error"
                  variant="outline"
                  label="暂时没兴趣"
                  icon="i-lucide-thumbs-down"
                  @click="handleVoteClick(0)"
                />
              </div>
            </Transition>
          </div>
          
          <template #footer>
            <div class="text-center space-y-2">
              <p v-if="statsStatus === 'idle' || statsStatus === 'pending'" role="status" class="text-sm text-gray-500">
                正在加载投票统计…
              </p>
              <div v-else-if="statsFailure" role="alert" class="space-y-2">
                <p class="text-sm text-error">{{ statsFailure }}</p>
                <UButton label="重新加载" variant="soft" @click="refreshStats()" />
              </div>
              <p v-else class="text-sm font-medium text-gray-500">
                已有 <span class="text-primary font-bold text-lg">{{ stats?.data?.total ?? 0 }}</span> 人参与投票
              </p>
              <!-- 显示统计详情 -->
              <div v-if="!statsFailure && statsStatus === 'success' && stats?.data?.agree != null && stats?.data?.disagree != null" class="flex justify-center gap-4 text-xs text-gray-400">
                <span>赞同: {{ stats.data.agree }}</span>
                <span>反对: {{ stats.data.disagree }}</span>
              </div>
            </div>
          </template>
        </UCard>
      </div>
    </UPageSection>

    <!-- Footer Space -->
    <div class="h-24"></div>
  </div>
</template>

<style scoped>
@keyframes reveal-bg {
  0% {
    transform: scale(1.8);
    filter: blur(30px);
  }
  100% {
    transform: scale(1);
    filter: blur(0);
  }
}

.bg-image-animate {
  animation: reveal-bg 2.5s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  will-change: transform, filter;
}

/* 标题切换动画 */
.title-fade-enter-active,
.title-fade-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.title-fade-enter-from {
  opacity: 0;
  transform: translateY(10px);
}
.title-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

/* 内容切换动画 */
.content-fade-enter-active,
.content-fade-leave-active {
  transition: all 0.4s cubic-bezier(0.4, 0, 0.2, 1);
}
.content-fade-enter-from {
  opacity: 0;
  transform: translateX(20px);
}
.content-fade-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
</style>
