<script setup lang="ts">
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  POPUP_EVENT_LABELS,
  parseTime,
  PopupEvent,
  PopupEventAction
} from '@/popup/mock'
import { getPopup, popupState } from '@/popup/store'
import { getDictLabel } from '@/system/dict'

const popupKeyword = ref('')
const userId = ref('')
const filterAction = ref<PopupEventAction | ''>('')
const startDate = ref('')
const endDate = ref('')

const actionOptions: PopupEventAction[] = ['show', 'click', 'close', 'later', 'never']

onLoad((query) => {
  if (query?.popupId) popupKeyword.value = String(query.popupId)
})

const scopedEvents = computed(() => {
  const popupKw = popupKeyword.value.trim().toLowerCase()
  const userKw = userId.value.trim().toLowerCase()
  const start = startDate.value ? parseTime(`${startDate.value} 00:00:00`) : 0
  const end = endDate.value ? parseTime(`${endDate.value} 23:59:59`) : 0

  return popupState.events
    .filter((event) => {
      const popup = getPopup(event.popup_id)
      if (popupKw) {
        const matchesId = event.popup_id.toLowerCase().includes(popupKw)
        const matchesTitle = popup?.title.toLowerCase().includes(popupKw) || false
        if (!matchesId && !matchesTitle) return false
      }
      if (userKw && !event.user_id.toLowerCase().includes(userKw)) return false
      const eventTime = parseTime(event.created_at)
      if (start && eventTime < start) return false
      if (end && eventTime > end) return false
      return true
    })
    .sort((a, b) => parseTime(b.created_at) - parseTime(a.created_at))
})

const stats = computed(() => {
  const counts: Record<PopupEventAction, number> = { show: 0, click: 0, close: 0, later: 0, never: 0 }
  scopedEvents.value.forEach((event) => { counts[event.action] += 1 })
  return counts
})

const clickRate = computed(() => {
  if (!stats.value.show) return '0.0'
  return ((stats.value.click / stats.value.show) * 100).toFixed(1)
})

const list = computed(() => scopedEvents.value.filter((event) => !filterAction.value || event.action === filterAction.value))
const hasFilter = computed(() => Boolean(
  popupKeyword.value.trim() || userId.value.trim() || filterAction.value || startDate.value || endDate.value
))

function popupTitle(popupId: string) {
  return getPopup(popupId)?.title || '弹窗已删除'
}

function eventButtonText(event: PopupEvent) {
  if (!event.button_action) return '—'
  const button = getPopup(event.popup_id)?.button_list.find((item) => item.action === event.button_action)
  return button?.label || getDictLabel('popup_button', event.button_action)
}

function selectAction(action: PopupEventAction) {
  filterAction.value = filterAction.value === action ? '' : action
}

function resetFilter() {
  popupKeyword.value = ''
  userId.value = ''
  filterAction.value = ''
  startDate.value = ''
  endDate.value = ''
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="popup-events" />

    <view class="page">
      <view class="breadcrumb">
        <text>消息弹窗</text><text class="sep">/</text><text class="cur">行为明细</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">弹窗行为明细</text>
          <text class="page-sub">查看弹出、点击及关闭行为，分析弹窗转化效果 · 当前 {{ list.length }} 条明细</text>
        </view>
        <wd-button plain size="small" @click="resetFilter">重置筛选</wd-button>
      </view>

      <view class="stats-section">
        <view class="section-head">
          <text class="section-title">行为概览</text>
          <text class="section-sub">数量随弹窗、用户和日期条件更新；点击行为卡片可筛选明细</text>
        </view>
        <view class="stats-grid">
          <view
            v-for="action in actionOptions"
            :key="action"
            class="stat-card"
            :class="[{ active: filterAction === action }, 'stat-' + action]"
            @click="selectAction(action)"
          >
            <view class="stat-label-row">
              <view class="stat-dot" />
              <text class="stat-label">{{ POPUP_EVENT_LABELS[action] }}数量</text>
            </view>
            <text class="stat-value">{{ stats[action] }}</text>
            <text class="stat-unit">次</text>
          </view>
          <view class="stat-card stat-rate">
            <view class="stat-label-row">
              <view class="stat-dot" />
              <text class="stat-label">点击率</text>
            </view>
            <view class="rate-line">
              <text class="stat-value">{{ clickRate }}</text><text class="rate-unit">%</text>
            </view>
            <text class="stat-formula">点击 {{ stats.click }} / 弹出 {{ stats.show }}</text>
          </view>
        </view>
      </view>

      <view class="filter-card">
        <view class="filter-line">
          <view class="input-wrap input-wrap--popup">
            <text class="input-label">弹窗</text>
            <input
              v-model="popupKeyword"
              class="text-input"
              placeholder="弹窗标题 / 弹窗 ID"
              placeholder-style="color:rgba(0,0,0,.45)"
            />
          </view>
          <view class="input-wrap input-wrap--user">
            <text class="input-label">用户 ID</text>
            <input
              v-model="userId"
              class="text-input"
              placeholder="输入用户 ID"
              placeholder-style="color:rgba(0,0,0,.45)"
            />
          </view>
          <view class="date-group">
            <text class="input-label">行为日期</text>
            <input v-model="startDate" class="date-input" placeholder="YYYY-MM-DD" placeholder-style="color:rgba(0,0,0,.45)" />
            <text class="date-sep">至</text>
            <input v-model="endDate" class="date-input" placeholder="YYYY-MM-DD" placeholder-style="color:rgba(0,0,0,.45)" />
          </view>
        </view>
        <view class="filter-line filter-line--actions">
          <text class="input-label">行为类型</text>
          <view class="chip" :class="{ active: filterAction === '' }" @click="filterAction = ''">全部行为</view>
          <view
            v-for="action in actionOptions"
            :key="action"
            class="chip"
            :class="{ active: filterAction === action }"
            @click="filterAction = action"
          >{{ POPUP_EVENT_LABELS[action] }}</view>
        </view>
      </view>

      <view class="table-meta">
        <text>行为记录</text>
        <text class="table-meta-sub">按行为时间倒序排列 · 共 {{ list.length }} / {{ popupState.events.length }} 条</text>
      </view>

      <scroll-view scroll-x class="table-scroll">
        <view class="table-card">
          <view class="table-head">
            <text class="col col-time">行为时间</text>
            <text class="col col-popup">弹窗</text>
            <text class="col col-user">用户</text>
            <text class="col col-trigger">触发时机</text>
            <text class="col col-action">行为</text>
            <text class="col col-button">按钮</text>
          </view>

          <block v-if="list.length">
            <view v-for="event in list" :key="event.id" class="table-row">
              <view class="col col-time">
                <text class="time-text">{{ event.created_at }}</text>
                <text class="event-id">{{ event.id }}</text>
              </view>
              <view class="col col-popup">
                <text class="popup-title">{{ popupTitle(event.popup_id) }}</text>
                <text class="popup-id">{{ event.popup_id }}</text>
              </view>
              <view class="col col-user">
                <view class="user-avatar">{{ event.user_id.slice(0, 1).toUpperCase() }}</view>
                <text class="user-id">{{ event.user_id }}</text>
              </view>
              <text class="col col-trigger body-text">{{ getDictLabel('popup_trigger', event.trigger) }}</text>
              <view class="col col-action">
                <text class="action-tag" :class="'action-' + event.action">{{ POPUP_EVENT_LABELS[event.action] }}</text>
              </view>
              <view class="col col-button">
                <text v-if="event.button_action" class="button-tag">{{ eventButtonText(event) }}</text>
                <text v-else class="no-button">—</text>
              </view>
            </view>
          </block>

          <view v-else class="empty-row">
            <wd-icon name="search" size="64rpx" color="rgba(0,0,0,.45)" />
            <text class="empty-title">{{ hasFilter ? '没有匹配的行为记录' : '暂无弹窗行为记录' }}</text>
            <text class="empty-desc">{{ hasFilter ? '请调整弹窗、用户、行为类型或日期条件后重试' : '本地演示产生弹出或点击行为后，将在这里展示明细' }}</text>
            <wd-button v-if="hasFilter" plain type="primary" size="small" @click="resetFilter">清空筛选条件</wd-button>
          </view>
        </view>
      </scroll-view>
    </view>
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
$warning: #faad14;
$error: #ff4d4f;

.page { min-height: 100vh; background: $bg-page; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted-2; } .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }
.stats-section { margin-bottom: 20rpx; }
.section-head { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; }
.section-title { color: $text-main; font-size: 27rpx; font-weight: 600; }
.section-sub { color: $muted; font-size: 20rpx; }
.stats-grid { display: grid; grid-template-columns: repeat(6, minmax(150rpx, 1fr)); gap: 12rpx; }
.stat-card { position: relative; min-height: 124rpx; padding: 16rpx 20rpx; overflow: hidden; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; box-sizing: border-box; cursor: pointer; transition: border-color .15s, background .15s; &:hover { border-color: $primary-hover; } &.active { background: $primary-light; border-color: $primary; } }
.stat-label-row { display: flex; align-items: center; gap: 8rpx; }
.stat-dot { width: 12rpx; height: 12rpx; background: $primary; border-radius: 50%; }
.stat-label { color: $text-2; font-size: 21rpx; }
.stat-value { display: inline-block; margin-top: 14rpx; color: $text-main; font-size: 42rpx; font-weight: 700; line-height: 1; }
.stat-unit { margin-left: 8rpx; color: $muted; font-size: 20rpx; }
.stat-click .stat-dot { background: $success; }
.stat-close .stat-dot { background: $muted; }
.stat-later .stat-dot { background: $warning; }
.stat-never .stat-dot { background: $error; }
.stat-rate { background: #fff; cursor: default; &:hover { border-color: $rule; } .stat-dot { background: $primary; } .stat-value { color: $primary; } }
.rate-line { display: flex; align-items: baseline; }
.rate-unit { margin-left: 5rpx; color: $primary; font-size: 23rpx; font-weight: 600; }
.stat-formula { display: block; margin-top: 8rpx; color: $muted; font-size: 17rpx; }
.filter-card { margin-bottom: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.filter-line { display: flex; align-items: center; gap: 16rpx; flex-wrap: wrap; }
.filter-line--actions { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.input-wrap { display: flex; align-items: center; gap: 10rpx; height: 60rpx; padding: 0 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.input-wrap--popup { width: 400rpx; }
.input-wrap--user { width: 320rpx; }
.input-label { flex-shrink: 0; color: $text-2; font-size: 22rpx; font-weight: 500; }
.text-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 22rpx; }
.date-group { display: flex; align-items: center; gap: 10rpx; }
.date-input { width: 190rpx; height: 56rpx; padding: 0 12rpx; color: $text-main; font-size: 21rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.date-sep { color: $muted; font-size: 21rpx; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; line-height: 1.4; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; } &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } }
.table-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; color: $text-main; font-size: 27rpx; font-weight: 600; }
.table-meta-sub { color: $muted; font-size: 20rpx; font-weight: 400; }
.table-scroll { width: 100%; white-space: nowrap; }
.table-card { min-width: 1540rpx; overflow: hidden; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; box-sizing: border-box; }
.table-head, .table-row { display: flex; align-items: center; padding: 16rpx 12rpx; border-bottom: 2rpx solid $split; box-sizing: border-box; }
.table-head { color: $text-2; font-size: 22rpx; font-weight: 500; background: $bg-secondary; }
.table-row { min-height: 96rpx; color: $text-2; font-size: 22rpx; transition: background .15s; &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.col { flex-shrink: 0; padding: 0 12rpx; box-sizing: border-box; }
.col-time { width: 270rpx; white-space: normal; }
.col-popup { width: 360rpx; white-space: normal; }
.col-user { display: flex; align-items: center; gap: 10rpx; width: 250rpx; }
.col-trigger { width: 230rpx; }
.col-action { width: 170rpx; }
.col-button { width: 260rpx; white-space: normal; }
.time-text { display: block; color: $text-main; font-size: 22rpx; line-height: 1.5; }
.event-id { display: block; overflow: hidden; margin-top: 4rpx; color: $muted-2; font-size: 17rpx; text-overflow: ellipsis; white-space: nowrap; }
.popup-title { display: -webkit-box; overflow: hidden; color: $text-main; font-size: 24rpx; font-weight: 500; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.popup-id { display: block; margin-top: 5rpx; color: $muted; font-size: 19rpx; }
.user-avatar { display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 44rpx; height: 44rpx; color: #fff; font-size: 20rpx; font-weight: 600; background: $primary; border-radius: 50%; }
.user-id { overflow: hidden; color: $text-main; font-size: 22rpx; text-overflow: ellipsis; }
.body-text { color: $text-2; font-size: 22rpx; }
.action-tag { display: inline-block; min-width: 76rpx; padding: 5rpx 12rpx; color: $primary; font-size: 20rpx; text-align: center; background: $primary-light; border-radius: 6rpx; box-sizing: border-box; }
.action-click { color: $success; background: #f6ffed; }
.action-close { color: $text-2; background: $bg-secondary; }
.action-later { color: $warning; background: #fffbe6; }
.action-never { color: $error; background: #fff2f0; }
.button-tag { display: inline-block; padding: 5rpx 12rpx; color: $text-2; font-size: 20rpx; line-height: 1.4; background: #fafafa; border: 2rpx solid $rule; border-radius: 6rpx; }
.no-button { color: $muted-2; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 14rpx; padding: 70rpx 24rpx; color: $muted; white-space: normal; }
.empty-title { color: $text-2; font-size: 26rpx; }
.empty-desc { margin-bottom: 8rpx; color: $muted; font-size: 22rpx; text-align: center; }

@media (max-width: 1400px) {
  .stats-grid { grid-template-columns: repeat(3, minmax(180rpx, 1fr)); }
  .section-head { align-items: flex-start; flex-direction: column; gap: 6rpx; }
}

@media (max-width: 900px) {
  .page-head { flex-direction: column; }
  .stats-grid { grid-template-columns: repeat(2, minmax(180rpx, 1fr)); }
  .input-wrap--popup, .input-wrap--user { width: 100%; }
  .date-group { flex-wrap: wrap; }
  .table-meta { align-items: flex-start; flex-direction: column; gap: 6rpx; }
}
</style>
