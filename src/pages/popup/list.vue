<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDialog } from '@wot-ui/ui/components/wd-dialog'
import {
  parseTime,
  PopupNotice,
  PopupType
} from '@/popup/mock'
import { popupState, resetPopupDemo, togglePopupStatus } from '@/popup/store'
import { hasPermission } from '@/system/auth'
import { getDictLabel, useDictOptions } from '@/system/dict'

type PopupTiming = 'active' | 'upcoming' | 'expired'
type TimingFilter = PopupTiming | ''

const resetDialog = useDialog('popup-list-reset')
const keyword = ref('')
const filterType = ref<PopupType | ''>('')
const filterStatus = ref<0 | 1 | ''>('')
const filterTiming = ref<TimingFilter>('')

const dictTypeOptions = useDictOptions('popup_type')
const typeOptions = computed<Array<{ value: PopupType; label: string }>>(() =>
  dictTypeOptions.value.map((option) => ({ value: option.value as PopupType, label: option.label }))
)
const canManage = computed(() => hasPermission('popup.manage'))

const timingOptions: Array<{ value: TimingFilter; label: string }> = [
  { value: '', label: '全部时效' },
  { value: 'active', label: '生效中' },
  { value: 'upcoming', label: '未开始' },
  { value: 'expired', label: '已过期' }
]

function getTiming(popup: PopupNotice) {
  const now = Date.now()
  if (parseTime(popup.start_time) > now) return { key: 'upcoming' as PopupTiming, label: '未开始' }
  if (parseTime(popup.end_time) < now) return { key: 'expired' as PopupTiming, label: '已过期' }
  return { key: 'active' as PopupTiming, label: '生效中' }
}

const list = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return popupState.popups
    .filter((popup) => {
      if (kw && !popup.title.toLowerCase().includes(kw) && !popup.id.toLowerCase().includes(kw)) return false
      if (filterType.value && popup.type !== filterType.value) return false
      if (filterStatus.value !== '' && popup.status !== filterStatus.value) return false
      if (filterTiming.value && getTiming(popup).key !== filterTiming.value) return false
      return true
    })
    .sort((a, b) => b.priority - a.priority || parseTime(b.updated_at) - parseTime(a.updated_at))
})

const onlineCount = computed(() => popupState.popups.filter((popup) => popup.status === 1).length)

function triggerText(popup: PopupNotice) {
  return popup.show_condition.triggers.map((trigger) => getDictLabel('popup_trigger', trigger)).join('、') || '未配置'
}

function buttonText(popup: PopupNotice) {
  return popup.button_list.map((button) => button.label || getDictLabel('popup_button', button.action)).join(' / ') || '无按钮'
}

function frequencySummary(popup: PopupNotice) {
  const rule = popup.limit_rule
  const minutes = Math.max(0, Number(rule.cooldown_minutes) || 0)
  const limit = Math.max(0, Number(rule.daily_limit) || 0)
  if (!rule.mode) {
    return {
      primary: '冷却 + 每日限次',
      secondary: `${minutes > 0 ? `冷却 ${minutes} 分钟` : '无冷却'}；${limit > 0 ? `每日最多 ${limit} 次` : '每日不限'}`
    }
  }
  if (rule.mode === 'always') return { primary: '每次触发都弹', secondary: '不限展示次数' }
  if (rule.mode === 'once') return { primary: '每人仅一次', secondary: '按用户展示记录' }
  if (rule.mode === 'daily') {
    return { primary: limit > 0 ? `每日最多 ${limit} 次` : '每日不限次数', secondary: '按自然日统计' }
  }
  return { primary: minutes > 0 ? `至少间隔 ${minutes} 分钟` : '不限时间间隔', secondary: '按上次展示计算' }
}

function resetFilter() {
  keyword.value = ''
  filterType.value = ''
  filterStatus.value = ''
  filterTiming.value = ''
}

function goEditor(popup?: PopupNotice) {
  const query = popup ? `?id=${encodeURIComponent(popup.id)}` : ''
  uni.navigateTo({ url: `/pages/popup/editor${query}` })
}

function goEvents(popup: PopupNotice) {
  uni.navigateTo({ url: `/pages/popup/events?popupId=${encodeURIComponent(popup.id)}` })
}

function checkManagePermission() {
  if (hasPermission('popup.manage')) return true
  uni.showToast({ title: '没有弹窗管理权限', icon: 'none' })
  return false
}

function changeStatus(popup: PopupNotice) {
  if (!checkManagePermission()) return
  const willOnline = popup.status !== 1
  togglePopupStatus(popup.id)
  uni.showToast({ title: willOnline ? '已上线' : '已下线', icon: 'success' })
}

async function confirmResetDemo() {
  if (!checkManagePermission()) return
  try {
    await resetDialog.confirm({
      title: '确认重置演示数据？',
      msg: '将恢复初始弹窗，并清空本地行为记录与用户弹窗状态。此操作不可撤销。',
      confirmButtonText: '确认重置',
      cancelButtonText: '取消',
      icon: 'warning'
    })
    resetPopupDemo()
    uni.showToast({ title: '演示数据已重置', icon: 'success' })
  } catch { /* 用户取消 */ }
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="popup-list" />

    <view class="page">
      <view class="breadcrumb">
        <text>消息弹窗</text><text class="sep">/</text><text class="cur">弹窗管理</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">消息弹窗</text>
          <text class="page-sub">管理 APP 弹窗内容、展示规则与上下线状态 · 共 {{ popupState.popups.length }} 个，已上线 {{ onlineCount }} 个</text>
        </view>
        <view class="head-btns">
          <wd-button v-if="canManage" plain type="error" size="small" @click="confirmResetDemo">重置演示数据</wd-button>
          <wd-button v-if="canManage" type="primary" size="small" @click="goEditor()">+ 新建弹窗</wd-button>
        </view>
      </view>

      <view class="filter-card">
        <view class="filter-line">
          <view class="search-box">
            <wd-icon name="search" size="28rpx" color="rgba(0,0,0,.45)" />
            <input
              v-model="keyword"
              class="search-input"
              placeholder="搜索弹窗标题 / ID"
              placeholder-style="color:rgba(0,0,0,.45)"
            />
          </view>
          <view class="filter-group">
            <text class="filter-label">类型</text>
            <view class="chip" :class="{ active: filterType === '' }" @click="filterType = ''">全部类型</view>
            <view
              v-for="option in typeOptions"
              :key="option.value"
              class="chip"
              :class="{ active: filterType === option.value }"
              @click="filterType = option.value"
            >{{ option.label }}</view>
          </view>
        </view>

        <view class="filter-line filter-line--bottom">
          <view class="filter-group">
            <text class="filter-label">状态</text>
            <view class="chip" :class="{ active: filterStatus === '' }" @click="filterStatus = ''">全部状态</view>
            <view class="chip" :class="{ active: filterStatus === 1 }" @click="filterStatus = 1">已上线</view>
            <view class="chip" :class="{ active: filterStatus === 0 }" @click="filterStatus = 0">已下线</view>
          </view>
          <view class="filter-group">
            <text class="filter-label">时效</text>
            <view
              v-for="option in timingOptions"
              :key="option.value || 'all'"
              class="chip"
              :class="{ active: filterTiming === option.value }"
              @click="filterTiming = option.value"
            >{{ option.label }}</view>
          </view>
          <text class="reset-link" @click="resetFilter">重置筛选</text>
        </view>
      </view>

      <view class="table-meta">
        <text>弹窗列表</text>
        <text class="table-meta-sub">按优先级降序、更新时间降序排列 · 当前 {{ list.length }} 条</text>
      </view>

      <view class="table-scroll">
        <view class="table-card">
          <view class="table-head">
            <text class="col col-title">标题 / ID</text>
            <text class="col col-type">类型</text>
            <text class="col col-priority">优先级</text>
            <text class="col col-status">状态</text>
            <text class="col col-trigger">触发时机</text>
            <text class="col col-validity">有效期</text>
            <text class="col col-frequency">频率</text>
            <text class="col col-buttons">按钮</text>
            <text class="col col-updated">更新时间</text>
            <text class="col col-action">操作</text>
          </view>

          <block v-if="list.length">
            <view v-for="item in list" :key="item.id" class="table-row">
              <view class="col col-title">
                <text class="popup-title">{{ item.title || '未命名弹窗' }}</text>
                <text class="popup-id">{{ item.id }}</text>
              </view>
              <view class="col col-type">
                <text class="type-tag" :class="'type-' + item.type">{{ getDictLabel('popup_type', item.type) }}</text>
              </view>
              <view class="col col-priority">
                <text class="priority-value">{{ item.priority }}</text>
              </view>
              <view class="col col-status">
                <view class="status-tag" :class="{ online: item.status === 1 }">
                  <view class="status-dot" />{{ item.status === 1 ? '已上线' : '已下线' }}
                </view>
              </view>
              <text class="col col-trigger body-text">{{ triggerText(item) }}</text>
              <view class="col col-validity">
                <view class="validity-head">
                  <text class="timing-tag" :class="'timing-' + getTiming(item).key">{{ getTiming(item).label }}</text>
                </view>
                <text class="time-text">{{ item.start_time }}</text>
                <text class="time-text">至 {{ item.end_time }}</text>
              </view>
              <view class="col col-frequency">
                <text class="body-text">{{ frequencySummary(item).primary }}</text>
                <text class="secondary-text">{{ frequencySummary(item).secondary }}</text>
              </view>
              <text class="col col-buttons body-text button-summary">{{ buttonText(item) }}</text>
              <text class="col col-updated time-text">{{ item.updated_at }}</text>
              <view class="col col-action">
                <view class="action-links">
                  <text class="link" @click="goEditor(item)">{{ canManage ? '编辑' : '查看' }}</text>
                  <text class="link" @click="goEvents(item)">查看行为</text>
                  <text v-if="canManage" class="link" :class="{ 'link--danger': item.status === 1 }" @click="changeStatus(item)">
                    {{ item.status === 1 ? '下线' : '上线' }}
                  </text>
                </view>
              </view>
            </view>
          </block>

          <view v-else class="empty-row">
            <wd-icon name="search" size="64rpx" color="rgba(0,0,0,.45)" />
            <text class="empty-title">没有匹配的弹窗</text>
            <text class="empty-desc">请调整关键词、类型、状态或时效条件后重试</text>
            <wd-button plain type="primary" size="small" @click="resetFilter">清空筛选条件</wd-button>
          </view>
        </view>
      </view>
    </view>

    <wd-dialog selector="popup-list-reset" />
  </view>
</template>

<style lang="scss" scoped>
$primary: #1677ff;
$primary-hover: #4096ff;
$primary-active: #0958d9;
$primary-light: #e6f4ff;
$text-main: rgba(0, 0, 0, .88);
$text-2: rgba(0, 0, 0, .65);
$muted: rgba(0, 0, 0, .45);
$muted-2: rgba(0, 0, 0, .45);
$rule: #d9d9d9;
$split: #f0f0f0;
$bg-page: #f5f5f5;
$bg-secondary: #fafafa;
$success: #52c41a;
$error: #ff4d4f;

.page { min-height: 100vh; background: $bg-page; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted-2; } .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }
.head-btns { display: flex; flex-shrink: 0; gap: 12rpx; flex-wrap: wrap; justify-content: flex-end; }
.filter-card { margin-bottom: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.filter-line { display: flex; align-items: center; gap: 20rpx; flex-wrap: wrap; }
.filter-line--bottom { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.search-box { display: flex; align-items: center; gap: 10rpx; width: 390rpx; height: 60rpx; padding: 0 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.search-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 24rpx; }
.filter-group { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.filter-label { margin-right: 4rpx; color: $text-2; font-size: 23rpx; font-weight: 500; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; line-height: 1.4; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; } &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } }
.reset-link { margin-left: auto; padding: 8rpx 0; color: $primary; font-size: 22rpx; cursor: pointer; &:hover { color: $primary-hover; } &:active { color: $primary-active; } }
.table-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; color: $text-main; font-size: 27rpx; font-weight: 600; }
.table-meta-sub { color: $muted; font-size: 20rpx; font-weight: 400; }
.table-scroll { width: 100%; max-width: 100%; overflow-x: auto; white-space: nowrap; -webkit-overflow-scrolling: touch; }
.table-card { min-width: 1280px; overflow: hidden; background: #fff; border: 1px solid $split; border-radius: 8px; box-sizing: border-box; }
.table-head, .table-row { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid $split; box-sizing: border-box; }
.table-head { color: $text-2; font-size: 14px; font-weight: 500; background: $bg-secondary; }
.table-row { min-height: 64px; color: $text-2; font-size: 14px; white-space: normal; transition: background .15s; &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.col { flex-shrink: 0; padding: 0 8px; box-sizing: border-box; }
.col-title { width: 180px; white-space: normal; }
.col-type { width: 100px; }
.col-priority { width: 72px; text-align: center; }
.col-status { width: 88px; }
.col-trigger { width: 144px; white-space: normal; }
.col-validity { width: 184px; }
.col-frequency { width: 136px; }
.col-buttons { width: 152px; white-space: normal; }
.col-updated { width: 152px; white-space: normal; }
.col-action { width: 160px; }
.popup-title { display: -webkit-box; overflow: hidden; color: $text-main; font-size: 25rpx; font-weight: 600; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.popup-id { display: block; margin-top: 6rpx; color: $muted; font-size: 19rpx; }
.type-tag { display: inline-block; padding: 5rpx 12rpx; color: #722ed1; font-size: 20rpx; background: #f9f0ff; border-radius: 6rpx; }
.type-firmware_upgrade { color: #f77234; background: #fff7e8; }
.type-app_update { color: $primary; background: $primary-light; }
.type-announcement { color: $success; background: #f6ffed; }
.type-ad_recommend { color: #d4380d; background: #fff2e8; }
.priority-value { display: inline-flex; align-items: center; justify-content: center; min-width: 48rpx; height: 40rpx; color: $text-main; font-size: 25rpx; font-weight: 600; background: #f0f0f0; border-radius: 8rpx; }
.status-tag { display: inline-flex; align-items: center; gap: 8rpx; padding: 4rpx 12rpx; color: $muted; font-size: 20rpx; background: $bg-secondary; border-radius: 12rpx; &.online { color: $success; background: #f6ffed; } }
.status-dot { width: 10rpx; height: 10rpx; background: currentColor; border-radius: 50%; }
.body-text { display: block; color: $text-2; font-size: 22rpx; line-height: 1.55; }
.secondary-text { display: block; margin-top: 5rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }
.validity-head { margin-bottom: 6rpx; }
.timing-tag { display: inline-block; padding: 3rpx 10rpx; color: $success; font-size: 18rpx; background: #f6ffed; border-radius: 8rpx; }
.timing-upcoming { color: $primary; background: $primary-light; }
.timing-expired { color: $muted; background: #f0f0f0; }
.time-text { display: block; color: $muted; font-size: 19rpx; line-height: 1.55; }
.button-summary { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.action-links { display: flex; align-items: center; gap: 18rpx; flex-wrap: wrap; }
.link { color: $primary; font-size: 22rpx; cursor: pointer; &:hover { color: $primary-hover; } &:active { color: $primary-active; } }
.link--danger { color: $error; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 14rpx; padding: 70rpx 24rpx; color: $muted; white-space: normal; }
.empty-title { color: $text-2; font-size: 26rpx; }
.empty-desc { margin-bottom: 8rpx; color: $muted; font-size: 22rpx; }

@media (max-width: 1100px) {
  .page-head { flex-direction: column; }
  .head-btns { justify-content: flex-start; }
  .search-box { width: 100%; }
  .reset-link { margin-left: 0; }
  .table-meta { align-items: flex-start; flex-direction: column; gap: 6rpx; }
}
</style>
