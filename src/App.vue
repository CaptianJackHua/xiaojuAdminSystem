<script setup lang="ts">
import { onHide, onLaunch, onShow } from '@dcloudio/uni-app'
import { currentAdmin, hasPermission } from '@/system/auth'
import { getFirstAccessiblePath, getNavigationEnd, getNavigationItem, LOGIN_PATH } from '@/system/navigation'

let redirecting = false

function normalizeUrl(url: string) {
  if (!url) return ''
  const path = url.split('?')[0]
  return path.startsWith('/') ? path : `/${path}`
}

function redirectTo(url: string) {
  redirecting = true
  uni.reLaunch({
    url,
    complete: () => setTimeout(() => { redirecting = false }, 50)
  })
}

function checkRoute(url: string) {
  if (redirecting || !url) return true
  const path = normalizeUrl(url)
  if (path === LOGIN_PATH) return true
  const item = getNavigationItem(path)
  if (!item) return true
  if (!currentAdmin.value) {
    redirectTo(`${LOGIN_PATH}?redirect=${encodeURIComponent(url)}`)
    return false
  }
  if (!hasPermission(item.permission)) {
    const end = getNavigationEnd(path) || 'admin'
    const target = getFirstAccessiblePath(end, hasPermission) || getFirstAccessiblePath(end === 'admin' ? 'app' : 'admin', hasPermission)
    uni.showToast({ title: '当前角色无权访问该页面', icon: 'none' })
    if (target) redirectTo(target)
    else redirectTo(LOGIN_PATH)
    return false
  }
  return true
}

function installGuards() {
  ;(['navigateTo', 'reLaunch', 'redirectTo', 'switchTab'] as const).forEach((method) => {
    uni.addInterceptor(method, {
      invoke(args) {
        return checkRoute(args.url)
      }
    })
  })
  // #ifdef H5
  window.addEventListener('hashchange', () => {
    const url = window.location.hash.slice(1)
    if (url) checkRoute(url)
  })
  // #endif
}

onLaunch(() => {
  installGuards()
  // #ifdef H5
  const initialUrl = window.location.hash.slice(1) || '/pages/index/index'
  checkRoute(initialUrl)
  // #endif
})

onShow(() => {})
onHide(() => {})
</script>

<style lang="scss">
page {
  --brand-primary: #1677ff;
  --brand-primary-hover: #4096ff;
  --brand-primary-active: #0958d9;
  --brand-primary-bg: #e6f4ff;
  --brand-blue: #1677ff;
  --brand-orange: #faad14;
  --text-main: rgba(0, 0, 0, .88);
  --text-sub: rgba(0, 0, 0, .65);
  --text-light: rgba(0, 0, 0, .45);
  --bg-page: #f5f5f5;
  --bg-white: #ffffff;
  --border-main: #d9d9d9;
  --border-split: #f0f0f0;
  --radius-card: 8px;
  --radius-sm: 6px;
  --shadow-card: 0 2px 8px rgba(0, 0, 0, .06);
  --wot-primary-1: #e6f4ff;
  --wot-primary-2: #bae0ff;
  --wot-primary-5: #4096ff;
  --wot-primary-6: #1677ff;
  --wot-primary-7: #0958d9;
  --wot-danger-main: #ff4d4f;
  --wot-warning-main: #faad14;
  --wot-success-main: #52c41a;
  --wot-button-radius-main: 6px;
  --wot-button-height-mini: 24px;
  --wot-button-height-small: 32px;
  --wot-button-height-medium: 36px;
  --wot-button-height-large: 40px;
  --wot-button-font-size-mini: 12px;
  --wot-button-font-size-small: 14px;
  --wot-button-font-size-medium: 14px;
  background: var(--bg-page);
  color: var(--text-main);
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Helvetica Neue', Arial, sans-serif;
  font-size: 14px;
}
view, text, image { box-sizing: border-box; }
.page {
  min-height: 100vh;
  padding: 88px 24px 32px 232px !important;
  color: var(--text-main);
  background: var(--bg-page);
  box-sizing: border-box;
}
.page .page-title { color: var(--text-main); font-size: 22px; font-weight: 600; line-height: 30px; }
.page .page-sub { color: var(--text-light); font-size: 12px; line-height: 20px; }
.page .breadcrumb { color: var(--text-light); font-size: 12px; line-height: 20px; }
.page .section-title { color: var(--text-main); font-weight: 600; }

/* 管理端公共密度：使用固定 px，避免局部 rpx 在桌面宽屏被放大。 */
page .page .page-head {
  gap: 16px;
  margin: 16px 0 !important;
}
page .page .page-title {
  color: var(--text-main) !important;
  font-size: 22px !important;
  font-weight: 600 !important;
  line-height: 30px !important;
}
page .page .page-sub {
  margin-top: 4px !important;
  color: var(--text-light) !important;
  font-size: 12px !important;
  line-height: 20px !important;
}
page .page .breadcrumb {
  color: var(--text-light) !important;
  font-size: 12px !important;
  line-height: 20px !important;
}
page .page .filter-card,
page .page .toolbar {
  margin-bottom: 16px !important;
  padding: 16px !important;
  border: 1px solid var(--border-split) !important;
  border-radius: 8px !important;
  box-shadow: none !important;
}
page .page .type-card {
  margin-bottom: 16px !important;
  padding: 12px 16px !important;
  border: 1px solid var(--border-split) !important;
  border-radius: 8px !important;
}
page .page .filter-row,
page .page .filter-line,
page .page .filter-group,
page .page .filter-pills {
  gap: 8px !important;
}
page .page .filter-row { margin-bottom: 12px !important; }
page .page .filter-line--bottom {
  margin-top: 12px !important;
  padding-top: 12px !important;
}
page .page .search-box,
page .page .search,
page .page .input,
page .page .form-input,
page .page .tp-input,
page .page .date-input {
  height: 32px !important;
  padding: 0 11px !important;
  border: 1px solid var(--border-main) !important;
  border-radius: 6px !important;
  font-size: 14px !important;
  line-height: 30px !important;
}
page .page .search-box { width: 280px !important; }
page .page .search { width: 240px !important; }
page .page .date-input { width: 136px !important; }
page .page .search-input {
  font-size: 14px !important;
  line-height: 30px !important;
}
page .page .chip,
page .page .pill,
page .page .type-chip,
page .page .tp-chip,
page .page .form-pill {
  padding: 3px 11px !important;
  border-radius: 6px !important;
  font-size: 14px !important;
  line-height: 20px !important;
}
page .page .filter-label,
page .page .reset-link,
page .page .date-sep {
  font-size: 14px !important;
  line-height: 22px !important;
}
page .page .type-card-title,
page .page .table-meta {
  font-size: 16px !important;
  line-height: 24px !important;
}
page .page .table-meta-sub {
  font-size: 12px !important;
  line-height: 20px !important;
}
page .page .table,
page .page .table-card {
  border: 1px solid var(--border-split) !important;
  border-radius: 8px !important;
  box-shadow: none !important;
  font-size: 14px !important;
}
page .page .table-head,
page .page .table-header {
  min-height: 40px !important;
  padding: 10px 16px !important;
  font-size: 14px !important;
  line-height: 22px !important;
}
page .page .table-row {
  min-height: 52px !important;
  padding: 12px 16px !important;
  font-size: 14px !important;
}
page .page .row-name,
page .page .popup-title,
page .page .primary-text,
page .page .body-text,
page .page .link,
page .page .gray-text,
page .page .actions {
  font-size: 14px !important;
  line-height: 22px !important;
}
page .page .row-code,
page .page .row-updated,
page .page .popup-id,
page .page .secondary-text,
page .page .time-text,
page .page .cover-type,
page .page .count {
  font-size: 12px !important;
  line-height: 20px !important;
}
page .page .status-tag,
page .page .type-tag,
page .page .timing-tag,
page .page .role-tag {
  padding: 0 8px !important;
  border-radius: 4px !important;
  font-size: 12px !important;
  line-height: 20px !important;
}
page .page .priority-value {
  min-width: 32px !important;
  height: 24px !important;
  font-size: 14px !important;
}
page .page .form-label,
page .page .label,
page .page .tp-label {
  margin-bottom: 6px !important;
  font-size: 14px !important;
  line-height: 22px !important;
}
@media (max-width: 760px) {
  .page { padding: 80px 16px 24px 176px !important; }
}
</style>
