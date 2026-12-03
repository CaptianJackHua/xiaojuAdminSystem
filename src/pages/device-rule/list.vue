<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  DEVICE_PROTOCOL_OPTIONS,
  getDeviceFieldLabel,
  getDeviceInterfaceLabel,
  getDeviceMapSdkLabel,
  getDeviceOperatorLabel,
  getDeviceProtocolLabel,
  getDeviceUiLabel
} from '@/device-rule/model'
import type { DeviceProtocol, DeviceRule } from '@/device-rule/model'
import { deviceRuleState, toggleDeviceRule } from '@/device-rule/store'
import { hasPermission } from '@/system/auth'

const keyword = ref('')
const filterProtocol = ref<DeviceProtocol | ''>('')
const filterStatus = ref<0 | 1 | ''>('')
const canManage = computed(() => hasPermission('device_rule.manage'))

const list = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return deviceRuleState.rules
    .filter((rule) => {
      if (kw && !rule.name.toLowerCase().includes(kw) && !rule.id.toLowerCase().includes(kw)) return false
      if (filterProtocol.value && rule.output.protocol !== filterProtocol.value) return false
      if (filterStatus.value !== '' && rule.status !== filterStatus.value) return false
      return true
    })
    .sort((left, right) => right.priority - left.priority || right.updated_at.localeCompare(left.updated_at))
})

const enabledCount = computed(() => deviceRuleState.rules.filter((rule) => rule.status === 1).length)

function conditionSummary(rule: DeviceRule) {
  if (!rule.conditions.length) return '未配置条件'
  return rule.conditions
    .map((condition) => `${getDeviceFieldLabel(condition.field)} ${getDeviceOperatorLabel(condition.operator)} ${condition.value.replace(/[,，;；]+/g, '、') || '—'}`)
    .join(' AND ')
}

function goEditor(rule?: DeviceRule) {
  const query = rule ? `?id=${encodeURIComponent(rule.id)}` : ''
  uni.navigateTo({ url: `/pages/device-rule/editor${query}` })
}

function changeStatus(rule: DeviceRule) {
  if (!hasPermission('device_rule.manage')) {
    uni.showToast({ title: '没有设备规则管理权限', icon: 'none' })
    return
  }
  const willEnable = rule.status !== 1
  toggleDeviceRule(rule.id)
  uni.showToast({ title: willEnable ? '规则已启用' : '规则已停用', icon: 'success' })
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="device-rule-list" />

    <view class="page">
      <view class="breadcrumb">
        <text>设备接入</text><text class="sep">/</text><text class="cur">设备规则</text>
      </view>

      <view class="page-head">
        <view>
          <text class="page-title">设备规则</text>
          <text class="page-sub">按优先级匹配设备上报信息并决定通信协议与端侧能力 · 共 {{ deviceRuleState.rules.length }} 条，已启用 {{ enabledCount }} 条</text>
        </view>
        <wd-button v-if="canManage" type="primary" size="small" @click="goEditor()">+ 新建规则</wd-button>
      </view>

      <view class="filter-card">
        <view class="filter-line">
          <view class="search-box">
            <wd-icon name="search" size="28rpx" color="rgba(0,0,0,.45)" />
            <input
              v-model="keyword"
              class="search-input"
              placeholder="搜索规则名称 / ID"
              placeholder-style="color:rgba(0,0,0,.45)"
            />
          </view>
          <view class="filter-group">
            <text class="filter-label">协议</text>
            <view class="chip" :class="{ active: filterProtocol === '' }" @click="filterProtocol = ''">全部协议</view>
            <view
              v-for="option in DEVICE_PROTOCOL_OPTIONS"
              :key="option.value"
              class="chip"
              :class="{ active: filterProtocol === option.value }"
              @click="filterProtocol = option.value"
            >{{ option.label }}</view>
          </view>
        </view>
        <view class="filter-line filter-line--bottom">
          <view class="filter-group">
            <text class="filter-label">状态</text>
            <view class="chip" :class="{ active: filterStatus === '' }" @click="filterStatus = ''">全部状态</view>
            <view class="chip" :class="{ active: filterStatus === 1 }" @click="filterStatus = 1">已启用</view>
            <view class="chip" :class="{ active: filterStatus === 0 }" @click="filterStatus = 0">已停用</view>
          </view>
        </view>
      </view>

      <view class="table-meta">
        <text>规则列表</text>
        <text class="table-meta-sub">按优先级降序、更新时间降序排列 · 当前 {{ list.length }} 条</text>
      </view>

      <view class="table-scroll">
        <view class="table-card">
          <view class="table-head">
            <text class="col col-name">名称 / ID</text>
            <text class="col col-priority">优先级</text>
            <text class="col col-conditions">AND 条件摘要</text>
            <text class="col col-protocol">协议</text>
            <text class="col col-output">UI / 终端类型 / 车型</text>
            <text class="col col-capabilities">行驶和定位</text>
            <text class="col col-status">状态</text>
            <text class="col col-updated">更新时间</text>
            <text class="col col-action">操作</text>
          </view>

          <block v-if="list.length">
            <view v-for="item in list" :key="item.id" class="table-row">
              <view class="col col-name">
                <text class="rule-name">{{ item.name || '未命名规则' }}</text>
                <text class="rule-id">{{ item.id }}</text>
              </view>
              <view class="col col-priority">
                <text class="priority-value">{{ item.priority }}</text>
              </view>
              <view class="col col-conditions">
                <text class="condition-summary">{{ conditionSummary(item) }}</text>
              </view>
              <view class="col col-protocol">
                <text class="protocol-tag" :class="'protocol-' + item.output.protocol">{{ getDeviceProtocolLabel(item.output.protocol) }}</text>
              </view>
              <view class="col col-output">
                <text class="body-text">{{ getDeviceUiLabel(item.output.ui_template) }}</text>
                <text class="secondary-text">终端：{{ item.output.terminal_type || '未指定' }}</text>
                <text class="secondary-text">车型：{{ item.output.car_model || '未指定' }}</text>
                <text class="secondary-text">接口：{{ getDeviceInterfaceLabel(item.output.interface_type) }}</text>
                <text v-if="item.output.interface_type === 'new'" class="secondary-text">固件：{{ item.output.firmware_types.length ? item.output.firmware_types.join('、') : '未限定' }}</text>
                <text class="secondary-text">地图：{{ getDeviceMapSdkLabel(item.output.map_sdk) }}</text>
              </view>
              <view class="col col-capabilities">
                <text class="capability-text" :class="{ off: !item.output.driving_data_enabled }">行驶数据 · {{ item.output.driving_data_enabled ? '开启' : '关闭' }}</text>
                <text class="capability-text" :class="{ off: !item.output.location_enabled }">车辆定位 · {{ item.output.location_enabled ? '开启' : '关闭' }}</text>
              </view>
              <view class="col col-status">
                <view class="status-tag" :class="{ online: item.status === 1 }">
                  <view class="status-dot" />{{ item.status === 1 ? '已启用' : '已停用' }}
                </view>
              </view>
              <text class="col col-updated time-text">{{ item.updated_at }}</text>
              <view class="col col-action">
                <view class="action-links">
                  <text class="link" @click="goEditor(item)">{{ canManage ? '编辑' : '查看' }}</text>
                  <text v-if="canManage" class="link" :class="{ 'link--danger': item.status === 1 }" @click="changeStatus(item)">
                    {{ item.status === 1 ? '停用' : '启用' }}
                  </text>
                </view>
              </view>
            </view>
          </block>

          <view v-else class="empty-row">
            <wd-icon name="search" size="64rpx" color="rgba(0,0,0,.45)" />
            <text class="empty-title">没有匹配的设备规则</text>
            <text class="empty-desc">请调整名称、协议或状态筛选条件后重试</text>
          </view>
        </view>
      </view>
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
$rule: #d9d9d9;
$split: #f0f0f0;
$bg-page: #f5f5f5;
$bg-secondary: #fafafa;
$success: #52c41a;
$error: #ff4d4f;

.page { min-height: 100vh; background: $bg-page; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted; } .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 24rpx; margin: 24rpx 0 20rpx; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; line-height: 1.5; }
.filter-card { margin-bottom: 16rpx; padding: 16rpx 20rpx; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.filter-line { display: flex; align-items: center; gap: 20rpx; flex-wrap: wrap; }
.filter-line--bottom { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.search-box { display: flex; align-items: center; gap: 10rpx; width: 390rpx; height: 60rpx; padding: 0 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; box-sizing: border-box; }
.search-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 24rpx; }
.filter-group { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; }
.filter-label { margin-right: 4rpx; color: $text-2; font-size: 23rpx; font-weight: 500; }
.chip { padding: 6rpx 14rpx; color: $text-2; font-size: 22rpx; line-height: 1.4; background: $bg-secondary; border: 2rpx solid transparent; border-radius: 12rpx; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; } &.active { color: $primary; font-weight: 500; background: $primary-light; border-color: #91caff; } }
.table-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; margin-bottom: 12rpx; color: $text-main; font-size: 27rpx; font-weight: 600; }
.table-meta-sub { color: $muted; font-size: 20rpx; font-weight: 400; }
.table-scroll { width: 100%; max-width: 100%; overflow-x: auto; white-space: nowrap; -webkit-overflow-scrolling: touch; }
.table-card { min-width: 1450px; overflow: hidden; background: #fff; border: 1px solid $split; border-radius: 8px; box-sizing: border-box; }
.table-head, .table-row { display: flex; align-items: center; padding: 12px 16px; border-bottom: 1px solid $split; box-sizing: border-box; }
.table-head { color: $text-2; font-size: 14px; font-weight: 500; background: $bg-secondary; }
.table-row { min-height: 76px; color: $text-2; font-size: 14px; white-space: normal; transition: background .15s; &:last-child { border-bottom: 0; } &:hover { background: $bg-secondary; } }
.col { flex-shrink: 0; padding: 0 8px; box-sizing: border-box; }
.col-name { width: 190px; }
.col-priority { width: 72px; text-align: center; }
.col-conditions { width: 300px; }
.col-protocol { width: 112px; }
.col-output { width: 172px; }
.col-capabilities { width: 150px; }
.col-status { width: 96px; }
.col-updated { width: 158px; }
.col-action { width: 116px; }
.rule-name { display: -webkit-box; overflow: hidden; color: $text-main; font-size: 25rpx; font-weight: 600; line-height: 1.45; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.rule-id { display: block; margin-top: 6rpx; color: $muted; font-size: 19rpx; }
.priority-value { display: inline-flex; align-items: center; justify-content: center; min-width: 48rpx; height: 40rpx; color: $text-main; font-size: 25rpx; font-weight: 600; background: #f0f0f0; border-radius: 8rpx; }
.condition-summary { display: -webkit-box; overflow: hidden; color: $text-2; font-size: 21rpx; line-height: 1.55; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.protocol-tag { display: inline-block; padding: 5rpx 12rpx; color: $primary; font-size: 20rpx; background: $primary-light; border-radius: 6rpx; }
.protocol-d22 { color: #722ed1; background: #f9f0ff; }
.protocol-bodyguard { color: #d4380d; background: #fff2e8; }
.body-text { display: block; color: $text-2; font-size: 22rpx; line-height: 1.5; }
.secondary-text { display: block; margin-top: 5rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }
.capability-text { display: block; color: $success; font-size: 20rpx; line-height: 1.75; &.off { color: $muted; } }
.status-tag { display: inline-flex; align-items: center; gap: 8rpx; padding: 4rpx 12rpx; color: $muted; font-size: 20rpx; background: $bg-secondary; border-radius: 12rpx; &.online { color: $success; background: #f6ffed; } }
.status-dot { width: 10rpx; height: 10rpx; background: currentColor; border-radius: 50%; }
.time-text { display: block; color: $muted; font-size: 19rpx; line-height: 1.55; }
.action-links { display: flex; align-items: center; gap: 18rpx; flex-wrap: wrap; }
.link { color: $primary; font-size: 22rpx; cursor: pointer; &:hover { color: $primary-hover; } &:active { color: $primary-active; } }
.link--danger { color: $error; }
.empty-row { display: flex; flex-direction: column; align-items: center; gap: 14rpx; padding: 70rpx 24rpx; color: $muted; white-space: normal; }
.empty-title { color: $text-2; font-size: 26rpx; }
.empty-desc { color: $muted; font-size: 22rpx; }

@media (max-width: 1100px) {
  .page-head { flex-direction: column; }
  .search-box { width: 100%; }
  .table-meta { align-items: flex-start; flex-direction: column; gap: 6rpx; }
}
</style>
