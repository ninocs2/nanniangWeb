declare module 'nprogress' {
  interface NProgressOptions {
    minimum?: number
    showSpinner?: boolean
    trickleSpeed?: number
  }

  interface NProgress {
    configure(options: NProgressOptions): NProgress
    start(): NProgress
    done(force?: boolean): NProgress
  }

  const nprogress: NProgress

  export default nprogress
}
