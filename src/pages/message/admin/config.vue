<script setup lang="ts">
import { computed, reactive } from 'vue'
import { useDialog } from '@wot-ui/ui/components/wd-dialog'
import { messageState, resetMessageDemo } from '@/message/store'
import { hasPermission } from '@/system/auth'

const resetDialog = useDialog('message-admin-config')
const form = reactive({
  initialLimit: '',
  replyBonus: '',
  recallSeconds: '',
  retentionDays: '',
  muteDefaultDays: '',
  minutelyRateLimit: '',
  sensitiveFilterEnabled: false,
  sensitiveFilterAction: 'mask' as 'mask' | 'block',
})

function syncForm() {
  form.initialLimit = String(messageState.config.initialLimit)
  form.replyBonus = String(messageState.config.replyBonus)
  form.recallSeconds = String(messageState.config.recallSeconds)
  form.retentionDays = String(messageState.config.retentionDays)
  form.muteDefaultDays = String(messageState.config.muteDefaultDays)
  form.minutelyRateLimit = String(messageState.config.minutelyRateLimit)
  form.sensitiveFilterEnabled = messageState.config.sensitiveFilterEnabled
  form.sensitiveFilterAction = messageState.config.sensitiveFilterAction
}
syncForm()

const ruleSummary = computed(() => {
  const config = messageState.config
  const recall = config.recallSeconds % 60 === 0
    ? `${config.recallSeconds / 60} 分钟`
    : `${config.recallSeconds} 秒`
  return [
    { label: '陌生人消息', value: `未回复前可发 ${config.initialLimit} 条，回复后追加 ${config.replyBonus} 条` },
    { label: '陌生人总上限', value: `对方已回复时共 ${config.initialLimit + config.replyBonus} 条（互关好友不限）` },
    { label: '消息撤回', value: config.recallSeconds === 0 ? '发送后不可撤回' : `发送后 ${recall} 内可撤回` },
    { label: '消息保存', value: config.retentionDays === 0 ? '永久保存' : `保存最近 ${config.retentionDays} 天的消息` },
    { label: '临时禁言', value: `管理员触发临时禁言时默认生效 ${config.muteDefaultDays} 天` },
    { label: '频率限制', value: config.minutelyRateLimit === 0 ? '不限制' : `单用户 60 秒内最多发送 ${config.minutelyRateLimit} 条` },
    { label: '敏感词过滤', value: config.sensitiveFilterEnabled
      ? `已开启 · ${config.sensitiveFilterAction === 'mask' ? '脱敏替换为 *** 后发送' : '直接拦截并提示修改后重发'}`
      : '已关闭，用户发送的消息不经过敏感词服务校验' },
  ]
})

function saveConfig() {
  if (!hasPermission('message.manage')) {
    uni.showToast({ title: '没有私信配置权限', icon: 'none' })
    return
  }
  const rawValues = [form.initialLimit, form.replyBonus, form.recallSeconds, form.retentionDays, form.muteDefaultDays, form.minutelyRateLimit]
  const numberValues = rawValues.map((value) => Number(value))
  if (rawValues.some((value) => !value.trim()) || numberValues.some((value) => !Number.isInteger(value) || value < 0)) {
    uni.showToast({ title: '请填写非负整数', icon: 'none' })
    return
  }
  if (Number(form.muteDefaultDays) < 1 || Number(form.muteDefaultDays) > 365) {
    uni.showToast({ title: '临时禁言天数需在 1-365 之间', icon: 'none' })
    return
  }
  Object.assign(messageState.config, {
    initialLimit: numberValues[0],
    replyBonus: numberValues[1],
    recallSeconds: numberValues[2],
    retentionDays: numberValues[3],
    muteDefaultDays: numberValues[4],
    minutelyRateLimit: numberValues[5],
    sensitiveFilterEnabled: form.sensitiveFilterEnabled,
    sensitiveFilterAction: form.sensitiveFilterAction,
  })
  uni.showToast({ title: '配置已保存并生效', icon: 'success' })
}

async function resetDemo() {
  if (!hasPermission('message.manage')) {
    uni.showToast({ title: '没有私信配置权限', icon: 'none' })
    return
  }
  try {
    await resetDialog.confirm({
      title: '确认重置演示数据？',
      msg: '将恢复全部用户、会话、聊天记录、举报工单和私信配置，APP 端也会同步恢复。此操作不可撤销。',
      confirmButtonText: '确认重置',
      cancelButtonText: '取消',
      icon: 'warning'
    })
    resetMessageDemo()
    syncForm()
    uni.showToast({ title: '演示数据已重置', icon: 'success' })
  } catch { /* 用户取消 */ }
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="msg-admin-config" />
    <view class="page">
      <view class="breadcrumb">
        <text>私信管理</text><text class="sep">/</text><text class="cur">私信配置</text>
      </view>
      <view class="page-head">
        <view>
          <text class="page-title">私信配置</text>
          <text class="page-sub">配置陌生人消息、撤回与保存周期 · 保存后即时联动 APP</text>
        </view>
        <wd-button v-if="hasPermission('message.manage')" plain type="error" size="small" @click="resetDemo">重置演示数据</wd-button>
      </view>

      <view class="config-grid">
        <view class="panel form-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">规则配置</text>
              <text class="panel-sub">所有数值仅支持非负整数，修改仅在保存后生效</text>
            </view>
            <text class="local-tag">本地表单副本</text>
          </view>

          <view class="form-section">
            <view class="section-title">陌生人私信</view>
            <view class="form-row">
              <view class="form-item">
                <text class="form-label">陌生人初始条数</text>
                <view class="input-wrap">
                  <input v-model="form.initialLimit" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">条</text>
                </view>
                <text class="form-hint">对方尚未回复时，陌生人最多可发送的消息数</text>
              </view>
              <view class="form-item">
                <text class="form-label">回复追加条数</text>
                <view class="input-wrap">
                  <input v-model="form.replyBonus" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">条</text>
                </view>
                <text class="form-hint">对方回复后，在初始条数基础上增加的发送额度</text>
              </view>
            </view>
          </view>

          <view class="form-section">
            <view class="section-title">消息管理</view>
            <view class="form-row">
              <view class="form-item">
                <text class="form-label">撤回时长</text>
                <view class="input-wrap">
                  <input v-model="form.recallSeconds" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">秒</text>
                </view>
                <text class="form-hint">消息发送后允许撤回的时长，0 表示不可撤回</text>
              </view>
              <view class="form-item">
                <text class="form-label">消息保存周期</text>
                <view class="input-wrap">
                  <input v-model="form.retentionDays" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">天</text>
                </view>
                <text class="form-hint">仅展示保存周期内的消息，0 表示永久保存</text>
              </view>
            </view>
          </view>

          <view class="form-section">
            <view class="section-title">安全治理与限流</view>
            <view class="form-row">
              <view class="form-item">
                <text class="form-label">临时禁言默认天数</text>
                <view class="input-wrap">
                  <input v-model="form.muteDefaultDays" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">天</text>
                </view>
                <text class="form-hint">举报处置与后台主动临时禁言的默认生效天数（1-365）</text>
              </view>
              <view class="form-item">
                <text class="form-label">每分钟发信频率上限</text>
                <view class="input-wrap">
                  <input v-model="form.minutelyRateLimit" class="form-input" type="digit" placeholder="请输入非负整数" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="input-unit">条/分</text>
                </view>
                <text class="form-hint">单用户 60 秒内最多发送条数，防恶意刷屏（0 表示不限制）</text>
              </view>
            </view>

            <view class="form-row form-row--vertical">
              <view class="form-item form-item--switch">
                <text class="form-label">敏感词过滤开关</text>
                <wd-switch v-model="form.sensitiveFilterEnabled" size="small" color="#1677ff" />
                <text class="form-hint">开启后发送私信自动经过平台敏感词服务校验</text>
              </view>
              <view class="form-item form-item--radios" v-if="form.sensitiveFilterEnabled">
                <text class="form-label">命中敏感词处理方式</text>
                <view class="radio-group">
                  <view class="radio-item" @click="form.sensitiveFilterAction = 'mask'">
                    <view class="radio-dot" :class="{ active: form.sensitiveFilterAction === 'mask' }" />
                    <text class="radio-text">脱敏替换为 *** 后发送（与圈子一致）</text>
                  </view>
                  <view class="radio-item" @click="form.sensitiveFilterAction = 'block'">
                    <view class="radio-dot" :class="{ active: form.sensitiveFilterAction === 'block' }" />
                    <text class="radio-text">直接拦截并提示修改后重发</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view class="form-footer">
            <text class="save-tip">保存后立即更新 messageState.config，并联动 APP 发送、撤回和消息保存规则</text>
            <wd-button v-if="hasPermission('message.manage')" type="primary" size="small" @click="saveConfig">保存配置</wd-button>
          </view>
        </view>

        <view class="panel summary-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">当前规则摘要</text>
              <text class="panel-sub">展示已保存并正在生效的配置</text>
            </view>
            <text class="effective-tag">生效中</text>
          </view>
          <view class="summary-list">
            <view v-for="(item, index) in ruleSummary" :key="item.label" class="summary-item">
              <view class="summary-index">{{ index + 1 }}</view>
              <view class="summary-content">
                <text class="summary-label">{{ item.label }}</text>
                <text class="summary-value">{{ item.value }}</text>
              </view>
            </view>
          </view>
          <view class="summary-note">
            <wd-icon name="info" size="26rpx" color="#1677ff" />
            <text>互关好友不受陌生人条数限制；账号被封禁或限制私信时不可发送消息。</text>
          </view>
        </view>
      </view>
    </view>
    <wd-dialog selector="message-admin-config" />
  </view>
</template>

<style lang="scss" scoped>
$primary: #1677ff; $primary-light: #e6f4ff;
$text-main: rgba(0, 0, 0, 0.88); $text-2: rgba(0, 0, 0, 0.65); $muted: rgba(0, 0, 0, 0.45); $muted-2: rgba(0, 0, 0, 0.45);
$rule: #d9d9d9; $split: #f0f0f0; $bg-page: #f5f5f5; $bg-secondary: #fafafa;
$success: #52c41a;

.page { min-height: 100vh; background: $bg-page; box-sizing: border-box; }
.breadcrumb { display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted-2; } .cur { color: $text-main; } }
.page-head { display: flex; align-items: flex-start; justify-content: space-between; margin: 24rpx 0 20rpx; }
.config-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(360rpx, 0.75fr); gap: 16rpx; align-items: start; }
.panel { min-width: 0; padding: 22rpx 24rpx; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.04); }
.panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; padding-bottom: 16rpx; border-bottom: 2rpx solid $split; }
.panel-title { display: block; color: $text-main; font-size: 28rpx; font-weight: 600; }
.panel-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 20rpx; }
.local-tag, .effective-tag { flex-shrink: 0; padding: 4rpx 12rpx; color: $text-2; font-size: 19rpx; background: $bg-secondary; border: 2rpx solid $split; border-radius: 12rpx; }
.effective-tag { color: $success; background: #f6ffed; border-color: #b7eb8f; }
.form-section { padding: 22rpx 0; border-bottom: 2rpx solid $split; }
.section-title { display: block; margin-bottom: 16rpx; color: $text-main; font-size: 25rpx; font-weight: 600; }
.form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22rpx; }
.form-item { min-width: 0; }
.form-label { display: block; margin-bottom: 8rpx; color: $text-2; font-size: 22rpx; font-weight: 500; }
.input-wrap { display: flex; align-items: center; height: 64rpx; overflow: hidden; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; transition: border-color 0.2s, box-shadow 0.2s; &:focus-within { border-color: $primary; box-shadow: 0 0 0 4rpx rgba(22, 119, 255, 0.1); } }
.form-input { flex: 1; min-width: 0; height: 100%; padding: 0 14rpx; color: $text-main; font-size: 25rpx; }
.input-unit { padding: 0 16rpx; color: $muted; font-size: 22rpx; border-left: 2rpx solid $split; }
.form-hint { display: block; margin-top: 8rpx; color: $muted; font-size: 19rpx; line-height: 1.5; }
.form-footer { display: flex; align-items: center; justify-content: space-between; gap: 20rpx; padding-top: 20rpx; }
.save-tip { max-width: 70%; color: $muted; font-size: 19rpx; line-height: 1.5; }
.summary-list { padding-top: 8rpx; }
.summary-item { display: flex; gap: 14rpx; padding: 20rpx 0; border-bottom: 2rpx solid $split; }
.summary-index { display: flex; flex-shrink: 0; align-items: center; justify-content: center; width: 36rpx; height: 36rpx; margin-top: 2rpx; color: $primary; font-size: 19rpx; background: $primary-light; border-radius: 50%; }
.summary-content { flex: 1; min-width: 0; }
.summary-label { display: block; color: $text-main; font-size: 23rpx; font-weight: 500; }
.summary-value { display: block; margin-top: 6rpx; color: $text-2; font-size: 21rpx; line-height: 1.55; }
.summary-note { display: flex; align-items: flex-start; gap: 10rpx; margin-top: 20rpx; padding: 14rpx; color: $text-2; font-size: 20rpx; line-height: 1.55; background: $primary-light; border: 2rpx solid #91caff; border-radius: 12rpx; }

.form-item--switch { display: flex; align-items: center; gap: 14rpx; .form-label { margin-bottom: 0; } }
.form-item--radios { margin-top: 8rpx; }
.radio-group { display: flex; flex-direction: column; gap: 12rpx; padding: 4rpx 0; }
.radio-item { display: flex; align-items: center; gap: 12rpx; cursor: pointer; }
.radio-dot { flex-shrink: 0; width: 28rpx; height: 28rpx; border: 2rpx solid $rule; border-radius: 50%; box-sizing: border-box; position: relative; transition: border-color 0.2s; &.active { border-color: $primary; &::after { content: ''; position: absolute; inset: 4rpx; background: $primary; border-radius: 50%; } } }
.radio-text { color: $text-2; font-size: 22rpx; }
</style>
