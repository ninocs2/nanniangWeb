import { reactive } from 'vue'

/**
 * 统一的图片 / 视频加载状态。
 * 每个调用方独立一份状态，key 建议包含业务 ID 与资源 URL。
 */
export function useMediaLoadState() {
  const loaded = reactive(new Set<string>())
  const failed = reactive(new Set<string>())

  const isLoaded = (key: string) => loaded.has(key)
  const isFailed = (key: string) => failed.has(key)
  const isPending = (key: string) => !loaded.has(key) && !failed.has(key)

  const markLoaded = (key: string) => {
    failed.delete(key)
    loaded.add(key)
  }

  const markFailed = (key: string) => {
    loaded.delete(key)
    failed.add(key)
  }

  const resetKey = (key: string) => {
    loaded.delete(key)
    failed.delete(key)
  }

  return {
    loaded,
    failed,
    isLoaded,
    isFailed,
    isPending,
    markLoaded,
    markFailed,
    resetKey
  }
}
