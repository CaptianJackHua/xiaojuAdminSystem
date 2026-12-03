<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  createEmptyPopup,
  DEFAULT_PRIORITIES,
  splitValues
} from '@/popup/mock'
import type {
  JumpType,
  PopupButton,
  PopupButtonAction,
  PopupContext,
  PopupLimitMode,
  PopupNotice,
  PopupTrigger,
  PopupType
} from '@/popup/mock'
import { canShow, getPopup, popupState, savePopup, track } from '@/popup/store'
import type { ShowCheck } from '@/popup/store'
import { hasPermission } from '@/system/auth'
import { getDictLabel, useDictOptions } from '@/system/dict'

const popupTypeDictOptions = useDictOptions('popup_type')
const triggerDictOptions = useDictOptions('popup_trigger')
const buttonDictOptions = useDictOptions('popup_button')
const jumpDictOptions = useDictOptions('popup_jump')
const carModelOptions = useDictOptions('car_model')
const terminalOptions = useDictOptions('terminal')
const userGroupOptions = useDictOptions('user_group')
const popupTypes = computed(() => popupTypeDictOptions.value.map((option) => ({
  value: option.value as PopupType,
  label: option.label
})))
const triggerTypes = computed(() => triggerDictOptions.value.map((option) => ({
  value: option.value as PopupTrigger,
  label: option.label
})))
const buttonActions = computed(() => buttonDictOptions.value.map((option) => ({
  value: option.value as PopupButtonAction,
  label: option.label
})))
const jumpTypes = computed(() => jumpDictOptions.value.map((option) => ({
  value: option.value as JumpType,
  label: option.label
})))
const terminalTypes = computed(() => [
  ...new Set(terminalOptions.value.map((option) => option.extra.type).filter(Boolean))
])
type TargetCondition = 'carModels' | 'terminalTypes' | 'terminalSerialNumbers' | 'vins'
const targetConditionOptions: Array<{ value: TargetCondition; label: string; fieldLabel: string; placeholder: string }> = [
  { value: 'carModels', label: '车型', fieldLabel: '车型（任一匹配）', placeholder: '请选择或输入车型字典值' },
  { value: 'terminalTypes', label: '终端类型', fieldLabel: '终端类型（任一匹配）', placeholder: '车机, 仪表' },
  { value: 'terminalSerialNumbers', label: '终端序列号', fieldLabel: '终端序列号（精确匹配）', placeholder: '多个序列号用逗号分隔' },
  { value: 'vins', label: '车架号', fieldLabel: '车架号（精确匹配）', placeholder: '多个车架号用逗号分隔' }
]
const frequencyOptions: Array<{ value: PopupLimitMode; label: string }> = [
  { value: 'always', label: '每次触发都弹' },
  { value: 'once', label: '每人仅一次' },
  { value: 'daily', label: '每日限次' },
  { value: 'interval', label: '时间间隔' }
]
const frequencyHints: Record<PopupLimitMode, string> = {
  always: '每次满足触发时机和展示条件时均可展示，不限制展示次数。',
  once: '每个用户对同一弹窗仅展示一次。',
  daily: '按自然日限制每个用户的展示次数，0 表示每日不限次数。',
  interval: '距上次展示达到指定分钟数后可再次展示，0 表示不限制间隔。'
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

const draft = ref<PopupNotice>(createEmptyPopup())
const isExisting = ref(false)
const saving = ref(false)
const priorityCustomized = ref(false)
const previewDraftId = `DRAFT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const visible = ref(false)
const checkResult = ref<ShowCheck>({ ok: false, reason: '等待校验' })
const frequencyMode = ref<PopupLimitMode>('daily')
const targetCondition = ref<TargetCondition>('carModels')

const textForm = reactive({
  priority: String(draft.value.priority),
  deviceModels: '',
  carModels: '',
  terminalTypes: '',
  terminalSerialNumbers: '',
  vins: '',
  userGroups: ''
})

const contextForm = reactive({
  userId: 'U-DEMO-001',
  appVersion: '3.7.0',
  firmwareVersion: '2.3.0',
  deviceModel: 'LJ-A2',
  carModel: 'c-m1',
  terminalType: '车机',
  terminalSerialNumber: 'SN-LJ-001',
  vin: 'LJGO2024000001',
  userGroups: '正式用户',
  trigger: 'home_enter' as PopupTrigger
})

const pageTitle = computed(() => isExisting.value ? '编辑消息弹窗' : '新建消息弹窗')
const canManage = computed(() => hasPermission('popup.manage'))
const targetConditionInfo = computed(() => targetConditionOptions.find((option) => option.value === targetCondition.value)!)
const categoryInfo = computed(() => {
  const content = {
    firmware_upgrade: { title: '固件升级信息', sub: '填写目标固件版本、升级包大小与下载地址' },
    app_update: { title: 'APP 更新信息', sub: '填写目标 APP 版本、安装包大小与下载地址' },
    announcement: { title: '公告跳转信息', sub: '配置用户点击详情按钮后打开的页面' },
    ad_recommend: { title: '广告投放信息', sub: '配置广告位标识与点击跳转页面' }
  }
  return content[draft.value.type]
})
const legacyFrequency = computed(() => !draft.value.limit_rule.mode)
const popupEnabled = computed({
  get: () => draft.value.status === 1,
  set: (value: boolean) => { draft.value.status = value ? 1 : 0 }
})

const normalizedDraft = computed<PopupNotice>(() => ({
  ...draft.value,
  priority: Number(textForm.priority),
  show_condition: {
    ...draft.value.show_condition,
    device_models: splitValues(textForm.deviceModels),
    car_models: targetCondition.value === 'carModels' ? splitValues(textForm.carModels) : [],
    terminal_types: targetCondition.value === 'terminalTypes' ? splitValues(textForm.terminalTypes) : [],
    terminal_serial_numbers: targetCondition.value === 'terminalSerialNumbers' ? splitValues(textForm.terminalSerialNumbers) : [],
    vins: targetCondition.value === 'vins' ? splitValues(textForm.vins) : [],
    user_groups: splitValues(textForm.userGroups)
  },
  button_list: draft.value.button_list.map((button) => ({ ...button })),
  jump_info: { ...draft.value.jump_info },
  extra_info: { ...draft.value.extra_info },
  limit_rule: { ...draft.value.limit_rule }
}))

const previewPopup = computed<PopupNotice>(() => ({
  ...normalizedDraft.value,
  id: draft.value.id || previewDraftId
}))

const previewContext = computed<PopupContext>(() => ({
  user_id: contextForm.userId.trim(),
  trigger: contextForm.trigger,
  app_version: contextForm.appVersion.trim(),
  firmware_version: contextForm.firmwareVersion.trim(),
  device_model: contextForm.deviceModel.trim(),
  car_model: contextForm.carModel.trim(),
  terminal_type: contextForm.terminalType.trim(),
  terminal_serial_number: contextForm.terminalSerialNumber.trim(),
  vin: contextForm.vin.trim(),
  user_tags: [],
  user_groups: splitValues(contextForm.userGroups)
}))

function syncTextForm(value: PopupNotice) {
  textForm.priority = String(value.priority)
  textForm.deviceModels = (value.show_condition.device_models ?? []).join(', ')
  textForm.carModels = (value.show_condition.car_models ?? []).join(', ')
  textForm.terminalTypes = (value.show_condition.terminal_types ?? []).join(', ')
  textForm.terminalSerialNumbers = (value.show_condition.terminal_serial_numbers ?? []).join(', ')
  textForm.vins = (value.show_condition.vins ?? []).join(', ')
  textForm.userGroups = (value.show_condition.user_groups ?? []).join(', ')
}

function appendConditionValue(field: 'carModels' | 'terminalTypes' | 'userGroups', value: string) {
  const values = splitValues(textForm[field])
  if (!values.includes(value)) values.push(value)
  textForm[field] = values.join(', ')
}

function resolveTargetCondition(value: PopupNotice): TargetCondition {
  if (value.show_condition.car_models?.length) return 'carModels'
  if (value.show_condition.terminal_types?.length) return 'terminalTypes'
  if (value.show_condition.terminal_serial_numbers?.length) return 'terminalSerialNumbers'
  if (value.show_condition.vins?.length) return 'vins'
  return 'carModels'
}

function resolveFrequencyMode(rule: PopupNotice['limit_rule']): PopupLimitMode {
  if (rule.mode) return rule.mode
  if (Number(rule.daily_limit) > 0) return 'daily'
  if (Number(rule.cooldown_minutes) > 0) return 'interval'
  return 'always'
}

function changeFrequencyMode(mode: PopupLimitMode) {
  if (frequencyMode.value === mode) return
  frequencyMode.value = mode
  const current = draft.value.limit_rule
  if (mode === 'always' || mode === 'once') {
    draft.value.limit_rule = { mode, cooldown_minutes: 0, daily_limit: 0 }
  } else if (mode === 'daily') {
    draft.value.limit_rule = {
      mode,
      cooldown_minutes: 0,
      daily_limit: Number(current.daily_limit) > 0 ? Number(current.daily_limit) : 1
    }
  } else {
    draft.value.limit_rule = {
      mode,
      cooldown_minutes: Number(current.cooldown_minutes) > 0 ? Number(current.cooldown_minutes) : 60,
      daily_limit: 0
    }
  }
}

onLoad((options) => {
  const id = options?.id ? String(options.id) : ''
  const source = id ? getPopup(id) : undefined
  const value = source ? clone(source) : createEmptyPopup()
  draft.value = value
  isExisting.value = Boolean(source)
  priorityCustomized.value = Boolean(source && source.priority !== DEFAULT_PRIORITIES[source.type])
  frequencyMode.value = resolveFrequencyMode(value.limit_rule)
  syncTextForm(value)
  targetCondition.value = resolveTargetCondition(value)
  visible.value = false
  if (id && !source) {
    uni.showToast({ title: '未找到原弹窗，已切换为新建', icon: 'none' })
  }
})

function changeType(type: PopupType) {
  if (draft.value.type === type) return
  draft.value.type = type
  if (!priorityCustomized.value) {
    const priority = DEFAULT_PRIORITIES[type]
    draft.value.priority = priority
    textForm.priority = String(priority)
  }
}

function onPriorityInput(event: any) {
  priorityCustomized.value = true
  textForm.priority = String(event.detail.value)
}

function onStatusChange(event: any) {
  popupEnabled.value = Boolean(event.detail.value)
}

function toggleTrigger(trigger: PopupTrigger) {
  const triggers = draft.value.show_condition.triggers
  const index = triggers.indexOf(trigger)
  if (index === -1) triggers.push(trigger)
  else triggers.splice(index, 1)
}

function addButton() {
  draft.value.button_list.push({ action: 'close', label: getDictLabel('popup_button', 'close') })
}

function removeButton(index: number) {
  draft.value.button_list.splice(index, 1)
}

function setButtonAction(index: number, action: PopupButtonAction) {
  const button = draft.value.button_list[index]
  if (!button || button.action === action) return
  const previousDefault = getDictLabel('popup_button', button.action)
  button.action = action
  if (!button.label.trim() || button.label === previousDefault) {
    button.label = getDictLabel('popup_button', action)
  }
}

function validateBeforeSave() {
  const value = normalizedDraft.value
  if (!value.title.trim()) return '请输入弹窗标题'
  if (!value.content.trim()) return '请输入弹窗正文'
  if (!value.show_condition.triggers.length) return '请至少选择一个触发时机'
  if (!value.button_list.length) return '请至少添加一个弹窗按钮'
  if (value.button_list.some((button) => !button.label.trim())) return '请填写全部按钮文案'
  const priorityText = textForm.priority.trim()
  const priority = Number(priorityText)
  if (!priorityText || !Number.isInteger(priority) || priority < 1 || priority > 10) {
    return '优先级须为 1 至 10 的整数'
  }
  return ''
}

function backToList() {
  uni.navigateBack({
    fail: () => uni.reLaunch({ url: '/pages/popup/list' })
  })
}

function submit() {
  if (!hasPermission('popup.manage')) {
    uni.showToast({ title: '没有弹窗管理权限', icon: 'none' })
    return
  }
  if (saving.value) return
  const error = validateBeforeSave()
  if (error) {
    uni.showToast({ title: error, icon: 'none' })
    return
  }
  saving.value = true
  const value = clone(normalizedDraft.value)
  value.title = value.title.trim()
  value.content = value.content.trim()
  value.cover_img = value.cover_img.trim()
  value.button_list = value.button_list.map((button) => ({ ...button, label: button.label.trim() }))
  const id = savePopup(value)
  draft.value.id = id
  isExisting.value = true
  uni.showToast({ title: '弹窗配置已保存', icon: 'success' })
  setTimeout(() => {
    saving.value = false
    backToList()
  }, 600)
}

function validatePreview() {
  checkResult.value = canShow(previewPopup.value, previewContext.value)
  if (!checkResult.value.ok) visible.value = false
  return checkResult.value
}

function simulateTrigger() {
  const result = validatePreview()
  if (!result.ok) {
    uni.showToast({ title: result.reason, icon: 'none' })
    return
  }
  visible.value = true
  track(previewPopup.value, previewContext.value, 'show')
}

function clearCurrentUserState() {
  const popupId = previewPopup.value.id
  const userId = previewContext.value.user_id
  let removed = 0
  for (let index = popupState.userStates.length - 1; index >= 0; index -= 1) {
    const state = popupState.userStates[index]
    if (state.popup_id === popupId && state.user_id === userId) {
      popupState.userStates.splice(index, 1)
      removed += 1
    }
  }
  visible.value = false
  validatePreview()
  uni.showToast({
    title: removed ? '已清除当前用户该弹窗状态' : '当前用户暂无该弹窗状态',
    icon: 'none'
  })
}

function handlePreviewButton(button: PopupButton) {
  const popup = previewPopup.value
  const context = previewContext.value
  visible.value = false

  if (button.action === 'detail' || button.action === 'upgrade') {
    track(popup, context, 'click', button.action)
    if (button.action === 'detail') {
      const jumpType = getDictLabel('popup_jump', popup.jump_info.type)
      const url = popup.jump_info.url.trim()
      uni.showToast({
        title: url ? `打开${jumpType}：${url}` : `打开${jumpType}（未配置 URL）`,
        icon: 'none',
        duration: 2500
      })
    } else {
      const version = popup.extra_info.target_version || '未填写目标版本'
      const size = popup.extra_info.package_size || '包大小未填写'
      uni.showToast({ title: `升级至 ${version}\n${size}`, icon: 'none', duration: 2500 })
    }
    return
  }

  track(popup, context, button.action, button.action)
}

watch([previewPopup, previewContext], () => {
  visible.value = false
  validatePreview()
}, { deep: true, immediate: true })
</script>

<template>
  <view class="shell">
    <app-sidebar active="popup-editor" />

    <view class="page">
      <view class="breadcrumb">
        <text>消息管理</text><text class="sep">/</text><text>消息弹窗</text><text class="sep">/</text><text class="cur">{{ pageTitle }}</text>
      </view>

      <view class="page-head">
        <view class="head-copy">
          <text class="page-title">{{ pageTitle }}</text>
          <text class="page-sub">独立草稿配置 · 右侧按演示用户实时校验 · 保存前不会修改列表数据</text>
        </view>
        <view class="head-btns">
          <wd-button plain size="small" @click="backToList">返回列表</wd-button>
          <wd-button v-if="canManage" type="primary" size="small" :loading="saving" @click="submit">保存配置</wd-button>
        </view>
      </view>

      <view class="workspace">
        <view class="config-scroll">
          <view class="config-content">
            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">弹窗类型</text>
                  <text class="card-sub">先选择分类，下方仅展示该类型需要的配置</text>
                </view>
                <text class="draft-tag">{{ isExisting ? draft.id : '未保存草稿' }}</text>
              </view>
              <view class="form-body">
                <view class="form-item">
                  <view class="choice-list">
                    <view
                      v-for="option in popupTypes"
                      :key="option.value"
                      class="choice-chip"
                      :class="{ active: draft.type === option.value }"
                      @click="changeType(option.value)"
                    >{{ option.label }}</view>
                  </view>
                  <text class="form-hint">切换类型会采用对应默认优先级；人工调整过优先级后不再自动覆盖，已填写内容不会清空。</text>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">APP 端显示内容</text>
                  <text class="card-sub">标题、正文、配图和交互按钮会直接同步到手机弹窗</text>
                </view>
              </view>

              <view class="form-body">
                <view class="form-item">
                  <text class="form-label required">弹窗标题</text>
                  <input v-model="draft.title" class="form-input" maxlength="80" placeholder="请输入弹窗标题" placeholder-style="color:rgba(0,0,0,.45)" />
                </view>
                <view class="form-item">
                  <text class="form-label required">弹窗正文</text>
                  <textarea v-model="draft.content" class="form-textarea" maxlength="1000" placeholder="请输入纯文本正文" placeholder-style="color:rgba(0,0,0,.45)" />
                  <text class="word-count">{{ draft.content.length }}/1000</text>
                </view>
                <view class="form-item">
                  <text class="form-label">配图 URL</text>
                  <input v-model="draft.cover_img" class="form-input" placeholder="https://...，留空则不显示配图" placeholder-style="color:rgba(0,0,0,.45)" />
                </view>

                <view class="button-editor-section">
                  <view class="button-editor-head">
                    <text class="form-label">交互按钮</text>
                    <wd-button v-if="canManage" plain type="primary" size="small" @click="addButton">+ 添加按钮</wd-button>
                  </view>
                  <view class="button-list-editor">
                    <view v-if="!draft.button_list.length" class="empty-buttons">尚未配置按钮，保存前至少添加一个。</view>
                    <view v-for="(button, index) in draft.button_list" :key="index" class="button-editor">
                      <view class="button-editor-head">
                        <text>按钮 {{ index + 1 }}</text>
                        <text v-if="canManage" class="delete-link" @click="removeButton(index)">删除</text>
                      </view>
                      <view class="choice-list action-list">
                        <view
                          v-for="option in buttonActions"
                          :key="option.value"
                          class="choice-chip action-chip"
                          :class="{ active: button.action === option.value }"
                          @click="setButtonAction(index, option.value)"
                        >{{ option.label }}</view>
                      </view>
                      <input v-model="button.label" class="form-input button-label-input" maxlength="20" placeholder="请输入按钮文案" placeholder-style="color:rgba(0,0,0,.45)" />
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">{{ categoryInfo.title }}</text>
                  <text class="card-sub">{{ categoryInfo.sub }}</text>
                </view>
              </view>
              <view class="form-body">
                <template v-if="draft.type === 'firmware_upgrade' || draft.type === 'app_update'">
                  <view class="form-grid">
                    <view class="form-item">
                      <text class="form-label">目标版本</text>
                      <input v-model="draft.extra_info.target_version" class="form-input" :placeholder="draft.type === 'firmware_upgrade' ? '如 2.4.0' : '如 3.8.0'" placeholder-style="color:rgba(0,0,0,.45)" />
                    </view>
                    <view class="form-item">
                      <text class="form-label">安装包大小</text>
                      <input v-model="draft.extra_info.package_size" class="form-input" placeholder="如 18.6 MB" placeholder-style="color:rgba(0,0,0,.45)" />
                    </view>
                  </view>
                  <view class="form-item">
                    <text class="form-label">下载地址</text>
                    <input v-model="draft.extra_info.download_url" class="form-input" placeholder="https://..." placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                </template>
                <template v-if="draft.type === 'announcement' || draft.type === 'ad_recommend'">
                  <view class="form-item">
                    <text class="form-label">详情按钮跳转类型</text>
                    <view class="choice-list">
                      <view
                        v-for="option in jumpTypes"
                        :key="option.value"
                        class="choice-chip"
                        :class="{ active: draft.jump_info.type === option.value }"
                        @click="draft.jump_info.type = option.value"
                      >{{ option.label }}</view>
                    </view>
                  </view>
                  <view v-if="draft.jump_info.type !== 'none'" class="form-item">
                    <text class="form-label">跳转 URL / 页面标识</text>
                    <input v-model="draft.jump_info.url" class="form-input" placeholder="请输入 H5 地址、商品地址或说明页地址" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                </template>
                <view v-if="draft.type === 'ad_recommend'" class="form-item">
                  <text class="form-label">广告位标识</text>
                  <input v-model="draft.extra_info.ad_slot" class="form-input" placeholder="如 home_popup_winter" placeholder-style="color:rgba(0,0,0,.45)" />
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">展示条件</text>
                  <text class="card-sub">不同条件需同时满足，同一条件多个值任一匹配；留空表示不限制</text>
                </view>
              </view>
              <view class="form-body">
                <view class="form-item">
                  <text class="form-label required">触发时机（可多选）</text>
                  <view class="choice-list">
                    <view
                      v-for="option in triggerTypes"
                      :key="option.value"
                      class="choice-chip check-chip"
                      :class="{ active: draft.show_condition.triggers.includes(option.value) }"
                      @click="toggleTrigger(option.value)"
                    >
                      <text class="check-mark">{{ draft.show_condition.triggers.includes(option.value) ? '✓' : '' }}</text>
                      {{ option.label }}
                    </view>
                  </view>
                </view>

                <view class="form-grid">
                  <view class="form-item">
                    <text class="form-label">APP 最低版本</text>
                    <input v-model="draft.show_condition.app_version_min" class="form-input" placeholder="如 3.0.0" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                  <view class="form-item">
                    <text class="form-label">APP 最高版本</text>
                    <input v-model="draft.show_condition.app_version_max" class="form-input" placeholder="如 3.9.9" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                  <view v-if="draft.type === 'firmware_upgrade'" class="form-item">
                    <text class="form-label">固件最低版本</text>
                    <input v-model="draft.show_condition.firmware_version_min" class="form-input" placeholder="如 2.0.0" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                  <view v-if="draft.type === 'firmware_upgrade'" class="form-item">
                    <text class="form-label">固件最高版本</text>
                    <input v-model="draft.show_condition.firmware_version_max" class="form-input" placeholder="如 2.3.9" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                </view>

                <view class="form-item">
                  <text class="form-label">设备型号</text>
                  <input v-model="textForm.deviceModels" class="form-input" placeholder="LJ-A2, LJ-S3；支持中英文逗号及换行分隔" placeholder-style="color:rgba(0,0,0,.45)" />
                </view>
                <view class="form-item">
                  <text class="form-label">定向条件（四选一）</text>
                  <view class="choice-list">
                    <view
                      v-for="option in targetConditionOptions"
                      :key="option.value"
                      class="choice-chip"
                      :class="{ active: targetCondition === option.value }"
                      @click="targetCondition = option.value"
                    >{{ option.label }}</view>
                  </view>
                  <text class="form-hint">每次仅使用一种定向条件；同一条件可填写多个值，任一匹配即可，留空表示不限制。</text>
                </view>
                <view class="form-item">
                  <text class="form-label">{{ targetConditionInfo.fieldLabel }}</text>
                  <input v-model="textForm[targetCondition]" class="form-input" :placeholder="targetConditionInfo.placeholder" placeholder-style="color:rgba(0,0,0,.45)" />
                  <view v-if="targetCondition === 'carModels'" class="choice-list dict-suggestions">
                    <view
                      v-for="option in carModelOptions"
                      :key="option.id"
                      class="choice-chip"
                      @click="appendConditionValue('carModels', option.value)"
                    >{{ option.label }}</view>
                  </view>
                  <view v-else-if="targetCondition === 'terminalTypes'" class="choice-list dict-suggestions">
                    <view
                      v-for="type in terminalTypes"
                      :key="type"
                      class="choice-chip"
                      @click="appendConditionValue('terminalTypes', type)"
                    >{{ type }}</view>
                  </view>
                </view>
                <view class="form-item">
                  <text class="form-label">用户分组（任一匹配）</text>
                  <input v-model="textForm.userGroups" class="form-input" placeholder="正式用户, 内测用户" placeholder-style="color:rgba(0,0,0,.45)" />
                  <view class="choice-list dict-suggestions">
                    <view
                      v-for="option in userGroupOptions"
                      :key="option.id"
                      class="choice-chip"
                      @click="appendConditionValue('userGroups', option.value)"
                    >{{ option.label }}</view>
                  </view>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">发布设置</text>
                  <text class="card-sub">配置弹窗优先级、上线状态与有效展示时间</text>
                </view>
              </view>
              <view class="form-body">
                <view class="form-grid">
                  <view class="form-item">
                    <text class="form-label required">优先级（1-10）</text>
                    <input :value="textForm.priority" class="form-input" type="number" placeholder="数值越大越优先" placeholder-style="color:rgba(0,0,0,.45)" @input="onPriorityInput" />
                    <text class="form-hint">多个弹窗同时满足条件时，优先展示数值较大的弹窗。</text>
                  </view>
                  <view class="form-item">
                    <text class="form-label">上线状态</text>
                    <view class="switch-field">
                      <switch :checked="popupEnabled" color="#1677ff" @change="onStatusChange" />
                      <text class="status-text" :class="{ online: popupEnabled }">{{ popupEnabled ? '已上线' : '已下线' }}</text>
                    </view>
                    <text class="form-hint">仅上线且处于有效期内的弹窗参与展示匹配。</text>
                  </view>
                </view>
                <view class="form-grid publish-time-grid">
                  <view class="form-item">
                    <text class="form-label required">生效时间</text>
                    <input v-model="draft.start_time" class="form-input" placeholder="YYYY-MM-DD HH:mm:ss" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                  <view class="form-item">
                    <text class="form-label required">失效时间</text>
                    <input v-model="draft.end_time" class="form-input" placeholder="YYYY-MM-DD HH:mm:ss" placeholder-style="color:rgba(0,0,0,.45)" />
                  </view>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">频控规则</text>
                  <text class="card-sub">控制同一用户的展示频率；展示次数由“模拟触发”写入</text>
                </view>
              </view>
              <view class="form-body">
                <view class="form-item">
                  <text class="form-label required">触发频率</text>
                  <view class="choice-list frequency-list">
                    <view
                      v-for="option in frequencyOptions"
                      :key="option.value"
                      class="choice-chip frequency-chip"
                      :class="{ active: frequencyMode === option.value }"
                      @click="changeFrequencyMode(option.value)"
                    >{{ option.label }}</view>
                  </view>
                  <text class="form-hint">{{ frequencyHints[frequencyMode] }}</text>
                </view>

                <view v-if="legacyFrequency" class="legacy-notice">
                  旧版组合规则：当前同时执行冷却时间和每日限次。主动切换频率模式后，将改为所选模式的单一规则。
                </view>
                <view v-if="legacyFrequency" class="form-grid frequency-params">
                  <view class="form-item">
                    <text class="form-label">展示冷却时间</text>
                    <view class="input-with-unit">
                      <input v-model.number="draft.limit_rule.cooldown_minutes" class="unit-input" type="digit" placeholder="0" placeholder-style="color:rgba(0,0,0,.45)" />
                      <text class="input-unit">分钟</text>
                    </view>
                  </view>
                  <view class="form-item">
                    <text class="form-label">每日最多展示</text>
                    <view class="input-with-unit">
                      <input v-model.number="draft.limit_rule.daily_limit" class="unit-input" type="digit" placeholder="0" placeholder-style="color:rgba(0,0,0,.45)" />
                      <text class="input-unit">次</text>
                    </view>
                  </view>
                </view>
                <view v-else-if="frequencyMode === 'daily'" class="form-item frequency-params">
                  <text class="form-label">每日最多展示</text>
                  <view class="input-with-unit">
                    <input v-model.number="draft.limit_rule.daily_limit" class="unit-input" type="digit" placeholder="0" placeholder-style="color:rgba(0,0,0,.45)" />
                    <text class="input-unit">次</text>
                  </view>
                </view>
                <view v-else-if="frequencyMode === 'interval'" class="form-item frequency-params">
                  <text class="form-label">距上次展示至少间隔</text>
                  <view class="input-with-unit">
                    <input v-model.number="draft.limit_rule.cooldown_minutes" class="unit-input" type="digit" placeholder="0" placeholder-style="color:rgba(0,0,0,.45)" />
                    <text class="input-unit">分钟</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="config-footer">
              <text>所有修改仅保存在当前独立草稿中，点击保存后写入弹窗列表。</text>
              <wd-button v-if="canManage" type="primary" size="small" :loading="saving" @click="submit">保存并返回列表</wd-button>
            </view>
          </view>
        </view>

        <view class="preview-column">
          <view class="preview-config">
            <view class="preview-heading">
              <view>
                <text class="preview-title">实时交互预览</text>
                <text class="preview-sub">修改草稿或演示用户后自动重新校验</text>
              </view>
              <text class="live-tag">DRAFT</text>
            </view>

            <view class="context-grid">
              <view class="context-item context-item--full">
                <text class="context-label">演示用户 ID</text>
                <input v-model="contextForm.userId" class="context-input" placeholder="用户 ID" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">APP 版本</text>
                <input v-model="contextForm.appVersion" class="context-input" placeholder="3.7.0" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view v-if="draft.type === 'firmware_upgrade'" class="context-item">
                <text class="context-label">固件版本</text>
                <input v-model="contextForm.firmwareVersion" class="context-input" placeholder="2.3.0" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">设备型号</text>
                <input v-model="contextForm.deviceModel" class="context-input" placeholder="LJ-A2" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">车型</text>
                <input v-model="contextForm.carModel" class="context-input" placeholder="如 c-m1" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">终端类型</text>
                <input v-model="contextForm.terminalType" class="context-input" placeholder="如 车机" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">终端序列号</text>
                <input v-model="contextForm.terminalSerialNumber" class="context-input" placeholder="如 SN-LJ-001" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">车架号</text>
                <input v-model="contextForm.vin" class="context-input" placeholder="请输入车架号" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">用户分组</text>
                <input v-model="contextForm.userGroups" class="context-input" placeholder="多个分组用逗号分隔" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">当前触发时机</text>
                <view class="context-triggers">
                  <view
                    v-for="option in triggerTypes"
                    :key="option.value"
                    class="context-trigger"
                    :class="{ active: contextForm.trigger === option.value }"
                    @click="contextForm.trigger = option.value"
                  >{{ option.label }}</view>
                </view>
              </view>
            </view>

            <view class="check-result" :class="{ ok: checkResult.ok }">
              <view class="check-dot" />
              <view class="check-copy">
                <text class="check-title">{{ checkResult.ok ? '当前可展示' : '当前被拦截' }}</text>
                <text class="check-reason">{{ checkResult.reason }}</text>
              </view>
            </view>

            <view class="preview-actions">
              <wd-button type="primary" size="small" @click="simulateTrigger">模拟触发</wd-button>
              <wd-button plain type="primary" size="small" @click="validatePreview">重新校验</wd-button>
            </view>
            <wd-button plain type="error" size="small" block @click="clearCurrentUserState">清除当前用户该弹窗状态</wd-button>
            <text class="preview-id">{{ isExisting ? '状态关联 ID' : '独立临时预览 ID' }}：{{ previewPopup.id }}</text>
          </view>

          <view class="phone-stage">
            <phone-demo>
              <view class="app-screen">
                <view class="mobile-nav">
                  <text class="mobile-brand">小驹 GO</text>
                  <text class="mobile-more">•••</text>
                </view>
                <view class="home-content">
                  <text class="home-greeting">下午好，准备出发吧</text>
                  <view class="vehicle-card">
                    <view>
                      <text class="vehicle-name">我的小驹</text>
                      <text class="vehicle-model">LJ-A2 · 已连接</text>
                    </view>
                    <view class="vehicle-power">
                      <text class="power-value">86%</text>
                      <text class="power-label">当前电量</text>
                    </view>
                  </view>
                  <view class="ride-stats">
                    <view class="stat-card"><text class="stat-value">28.6</text><text class="stat-label">本周骑行 km</text></view>
                    <view class="stat-card"><text class="stat-value">126</text><text class="stat-label">骑行时长 min</text></view>
                  </view>
                  <view class="week-card">
                    <text class="week-title">骑行周报</text>
                    <text class="week-sub">每一次出发，都有迹可循</text>
                    <view class="week-chart"><view v-for="height in [28, 45, 36, 68, 52, 82, 62]" :key="height" :style="{ height: `${height}%` }" /></view>
                  </view>
                </view>

                <view v-if="!visible" class="preview-placeholder">
                  <text class="placeholder-title">{{ checkResult.ok ? '条件校验已通过' : '弹窗暂不展示' }}</text>
                  <text class="placeholder-sub">{{ checkResult.ok ? '点击“模拟触发”查看实时弹窗' : checkResult.reason }}</text>
                </view>

                <view v-if="visible && checkResult.ok" class="popup-layer">
                  <view class="popup-mask" />
                  <view class="popup-dialog">
                    <image v-if="draft.cover_img.trim()" class="popup-cover" :src="draft.cover_img.trim()" mode="aspectFill" />
                    <view class="popup-body">
                      <view class="popup-meta">
                        <text class="popup-badge" :class="draft.type">{{ getDictLabel('popup_type', draft.type) }}</text>
                        <text class="popup-priority">优先级 {{ textForm.priority || '—' }}</text>
                      </view>
                      <text class="popup-title">{{ draft.title || '请输入弹窗标题' }}</text>
                      <text class="popup-content">{{ draft.content || '请输入弹窗正文，这里会实时展示草稿内容。' }}</text>
                      <view v-if="(draft.type === 'firmware_upgrade' || draft.type === 'app_update') && draft.extra_info.target_version" class="version-note">
                        目标版本 {{ draft.extra_info.target_version }}<text v-if="draft.extra_info.package_size"> · {{ draft.extra_info.package_size }}</text>
                      </view>
                      <view class="popup-actions">
                        <view
                          v-for="(button, index) in draft.button_list"
                          :key="`${button.action}-${index}`"
                          class="popup-action"
                          :class="{ primary: button.action === 'detail' || button.action === 'upgrade', danger: button.action === 'never' }"
                          @click="handlePreviewButton(button)"
                        >{{ button.label || getDictLabel('popup_button', button.action) }}</view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </phone-demo>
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

.page {
  height: 100vh;
  min-height: 700px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: $bg-page;
}
.breadcrumb { flex-shrink: 0; display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted; } .cur { color: $text-main; } }
.page-head { flex-shrink: 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 20rpx; margin: 24rpx 0 20rpx; }
.head-copy { min-width: 0; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; }
.head-btns { flex-shrink: 0; display: flex; gap: 14rpx; }
.workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 460px; gap: 22rpx; align-items: start; }
.config-scroll { height: 100%; min-width: 0; overflow-y: auto; padding-right: 8rpx; box-sizing: border-box; scrollbar-width: thin; }
.config-content { padding-bottom: 24rpx; }
.form-card { margin-bottom: 16rpx; overflow: hidden; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; }
.card-head { min-height: 76rpx; padding: 16rpx 20rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 16rpx; border-bottom: 2rpx solid $split; }
.card-title { display: block; color: $text-main; font-size: 28rpx; font-weight: 600; }
.card-sub { display: block; margin-top: 6rpx; color: $muted; font-size: 20rpx; line-height: 1.45; }
.draft-tag, .live-tag { flex-shrink: 0; max-width: 240rpx; padding: 5rpx 12rpx; overflow: hidden; color: $primary; background: $primary-light; border-radius: 20rpx; font-size: 19rpx; text-overflow: ellipsis; white-space: nowrap; }
.form-body { padding: 20rpx; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; }
.form-item { min-width: 0; margin-bottom: 16rpx; &:last-child { margin-bottom: 0; } }
.form-grid .form-item { margin-bottom: 0; }
.form-grid + .form-item, .form-item + .form-grid, .form-grid + .form-grid { margin-top: 20rpx; }
.form-label { display: block; margin-bottom: 9rpx; color: $text-2; font-size: 22rpx; font-weight: 500; }
.required::before { content: '*'; margin-right: 5rpx; color: $error; }
.form-input { width: 100%; height: 60rpx; padding: 0 14rpx; box-sizing: border-box; color: $text-main; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; font-size: 24rpx; }
.form-textarea { width: 100%; height: 144rpx; padding: 12rpx 14rpx; box-sizing: border-box; color: $text-main; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; font-size: 24rpx; line-height: 1.65; }
.word-count { display: block; margin-top: -30rpx; margin-right: 12rpx; margin-bottom: 8rpx; position: relative; color: $muted; font-size: 18rpx; text-align: right; pointer-events: none; }
.form-hint { display: block; margin-top: 9rpx; color: $muted; font-size: 19rpx; line-height: 1.5; }
.choice-list { display: flex; flex-wrap: wrap; gap: 10rpx; }
.dict-suggestions { margin-top: 10rpx; }
.choice-chip { min-height: 52rpx; padding: 0 16rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: $text-2; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; font-size: 22rpx; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; border-color: $primary-hover; } &.active { color: $primary; background: $primary-light; border-color: $primary; font-weight: 500; } }
.check-chip { min-width: 170rpx; }
.check-mark { width: 24rpx; margin-right: 3rpx; color: $primary; }
.switch-field { height: 60rpx; padding: 0 14rpx; box-sizing: border-box; display: flex; align-items: center; gap: 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; }
.status-text { color: $muted; font-size: 23rpx; &.online { color: $success; } }
.button-editor-section { padding-top: 20rpx; border-top: 2rpx solid $split; }
.button-editor-section > .button-editor-head .form-label { margin-bottom: 0; }
.button-list-editor { display: flex; flex-direction: column; gap: 16rpx; }
.empty-buttons { padding: 24rpx; color: $muted; background: $bg-secondary; border: 2rpx dashed $rule; border-radius: 12rpx; font-size: 22rpx; text-align: center; }
.button-editor { padding: 14rpx; background: $bg-secondary; border: 2rpx solid $split; border-radius: 12rpx; }
.button-editor-head { margin-bottom: 12rpx; display: flex; align-items: center; justify-content: space-between; color: $text-2; font-size: 22rpx; font-weight: 500; }
.delete-link { color: $error; font-size: 21rpx; font-weight: 400; cursor: pointer; }
.action-chip { flex: 1; min-width: 105rpx; padding: 0 10rpx; font-size: 20rpx; }
.button-label-input { margin-top: 14rpx; background: #fff; }
.input-with-unit { height: 60rpx; display: flex; align-items: center; overflow: hidden; border: 2rpx solid $rule; border-radius: 12rpx; }
.unit-input { flex: 1; min-width: 0; height: 100%; padding: 0 15rpx; box-sizing: border-box; color: $text-main; font-size: 24rpx; }
.input-unit { height: 38rpx; padding: 0 16rpx; display: flex; align-items: center; color: $muted; border-left: 2rpx solid #f0f0f0; font-size: 21rpx; }
.frequency-chip { flex: 1; min-width: 160rpx; }
.frequency-params { margin-top: 20rpx; }
.legacy-notice { padding: 12rpx 14rpx; color: #ad6800; background: #fffbe6; border: 2rpx solid #ffe58f; border-radius: 12rpx; font-size: 20rpx; line-height: 1.55; }
.config-footer { padding: 16rpx 20rpx; display: flex; align-items: center; justify-content: space-between; gap: 20rpx; color: $muted; background: #fff; border: 2rpx solid $rule; border-radius: 16rpx; font-size: 20rpx; line-height: 1.5; }

.preview-column { height: 100%; position: sticky; top: 0; overflow-y: auto; padding: 0 4px 24px; box-sizing: border-box; scrollbar-width: thin; }
.preview-config { padding: 14px; background: #fff; border: 1px solid $rule; border-radius: 8px; }
.preview-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; margin-bottom: 15px; }
.preview-title { display: block; color: $text-main; font-size: 16px; font-weight: 600; }
.preview-sub { display: block; margin-top: 5px; color: $muted; font-size: 11px; }
.live-tag { padding: 4px 9px; font-size: 10px; letter-spacing: 1px; }
.context-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.context-item { min-width: 0; }
.context-item--full { grid-column: 1 / -1; }
.context-label { display: block; margin-bottom: 6px; color: $text-2; font-size: 11px; }
.context-input { width: 100%; height: 32px; padding: 0 10px; box-sizing: border-box; color: $text-main; background: #fff; border: 1px solid $rule; border-radius: 6px; font-size: 12px; }
.context-triggers { display: flex; gap: 6px; }
.context-trigger { flex: 1; min-width: 0; height: 32px; display: flex; align-items: center; justify-content: center; color: $text-2; background: #fff; border: 1px solid $rule; border-radius: 6px; font-size: 10px; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; border-color: $primary-hover; } &.active { color: $primary; background: $primary-light; border-color: $primary; } }
.check-result { margin-top: 12px; padding: 10px 12px; display: flex; align-items: flex-start; gap: 9px; color: $error; background: #fff2f0; border: 1px solid #ffccc7; border-radius: 6px; &.ok { color: $success; background: #f6ffed; border-color: #b7eb8f; } }
.check-dot { width: 7px; height: 7px; flex-shrink: 0; margin-top: 4px; background: currentColor; border-radius: 50%; }
.check-copy { flex: 1; min-width: 0; }
.check-title { display: block; font-size: 12px; font-weight: 600; }
.check-reason { display: block; margin-top: 3px; color: $text-2; font-size: 11px; line-height: 1.45; }
.preview-actions { margin: 12px 0 9px; display: flex; gap: 8px; }
.preview-id { display: block; margin-top: 9px; overflow: hidden; color: $muted; font-size: 9px; text-align: center; text-overflow: ellipsis; white-space: nowrap; }
.phone-stage { padding-top: 16px; display: flex; justify-content: center; }

.app-screen { height: 100%; position: relative; overflow: hidden; color: $text-main; background: $bg-page; }
.mobile-nav { height: 52px; padding: 0 18px; display: flex; align-items: center; justify-content: space-between; background: #fff; border-bottom: 1px solid $split; }
.mobile-brand { font-size: 19px; font-weight: 700; }
.mobile-more { color: $text-2; font-size: 16px; letter-spacing: 2px; }
.home-content { padding: 18px 16px; filter: blur(0); }
.home-greeting { display: block; margin-bottom: 13px; color: $text-2; font-size: 12px; }
.vehicle-card { padding: 16px; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; color: #fff; background: $primary; border-radius: 8px; }
.vehicle-name { display: block; font-size: 17px; font-weight: 600; }
.vehicle-model { display: block; margin-top: 6px; color: rgba(255, 255, 255, 0.75); font-size: 10px; }
.vehicle-power { text-align: right; }
.power-value { display: block; font-size: 27px; font-weight: 700; }
.power-label { display: block; margin-top: 2px; color: rgba(255, 255, 255, 0.75); font-size: 9px; }
.ride-stats { margin-top: 12px; display: flex; gap: 10px; }
.stat-card { flex: 1; padding: 12px; box-sizing: border-box; background: #fff; border: 1px solid $split; border-radius: 8px; }
.stat-value { display: block; font-size: 20px; font-weight: 700; }
.stat-label { display: block; margin-top: 5px; color: $muted; font-size: 9px; }
.week-card { margin-top: 12px; padding: 14px; box-sizing: border-box; background: #fff; border: 1px solid $split; border-radius: 8px; }
.week-title { display: block; font-size: 13px; font-weight: 600; }
.week-sub { display: block; margin-top: 4px; color: $muted; font-size: 9px; }
.week-chart { height: 74px; margin-top: 12px; display: flex; align-items: flex-end; justify-content: space-around; gap: 9px; }
.week-chart view { flex: 1; max-width: 20px; background: #91caff; border-radius: 4px 4px 2px 2px; }
.preview-placeholder { position: absolute; left: 24px; right: 24px; bottom: 24px; padding: 12px; box-sizing: border-box; color: $text-2; background: rgba(255, 255, 255, .96); border: 1px solid $rule; border-radius: 8px; text-align: center; }
.placeholder-title { display: block; font-size: 12px; font-weight: 600; }
.placeholder-sub { display: block; margin-top: 5px; color: $muted; font-size: 9px; line-height: 1.45; }
.popup-layer { position: absolute; z-index: 20; inset: 0; padding: 24px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; }
.popup-mask { position: absolute; inset: 0; background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(2px); }
.popup-dialog { width: 100%; max-height: 92%; position: relative; overflow-y: auto; overflow-x: hidden; background: #fff; border-radius: 8px; box-shadow: 0 4px 12px rgba(0, 0, 0, .12); }
.popup-cover { display: block; width: 100%; height: 128px; background: #f0f0f0; }
.popup-body { padding: 20px; }
.popup-meta { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.popup-badge { padding: 4px 9px; color: $primary; background: $primary-light; border-radius: 6px; font-size: 9px; font-weight: 600; }
.popup-badge.firmware_upgrade { color: #722ed1; background: #f5e8ff; }
.popup-badge.app_update { color: $primary; background: $primary-light; }
.popup-badge.announcement { color: $success; background: #f6ffed; }
.popup-badge.ad_recommend { color: #faad14; background: #fffbe6; }
.popup-priority { color: $muted; font-size: 8px; }
.popup-title { display: block; margin-top: 14px; color: $text-main; font-size: 19px; font-weight: 700; line-height: 1.4; }
.popup-content { display: block; margin-top: 10px; color: $text-2; font-size: 12px; line-height: 1.75; white-space: pre-wrap; word-break: break-word; }
.version-note { margin-top: 12px; padding: 9px 10px; color: $text-2; background: $bg-secondary; border-radius: 6px; font-size: 10px; }
.popup-actions { margin-top: 16px; display: flex; flex-wrap: wrap; gap: 8px; }
.popup-action { flex: 1 1 42%; min-height: 36px; padding: 8px 10px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: $text-2; background: #fff; border: 1px solid $rule; border-radius: 6px; font-size: 11px; text-align: center; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; border-color: $primary-hover; } &.primary { color: #fff; background: $primary; border-color: $primary; font-weight: 500; &:hover { background: $primary-hover; } } &.danger { color: $error; } }
.popup-action:only-child { flex-basis: 100%; }

@media (max-width: 1200px) {
  .page { height: auto; min-height: 100vh; display: block; overflow: visible; }
  .workspace { display: flex; flex-direction: column; }
  .config-scroll { width: 100%; height: auto; overflow: visible; padding-right: 0; }
  .preview-column { width: 100%; height: auto; position: static; overflow: visible; padding: 0 0 24px; }
  .preview-config { width: 100%; box-sizing: border-box; }
  .phone-stage { width: 100%; }
}

@media (max-width: 640px) {
  .page-head { flex-direction: column; }
  .head-btns { width: 100%; justify-content: flex-end; }
  .form-grid { grid-template-columns: 1fr; }
  .form-grid .form-item + .form-item { margin-top: 0; }
  .config-footer { align-items: flex-start; flex-direction: column; }
  .phone-stage :deep(.phone-demo) { width: 100%; max-width: 420px; height: 740px; }
}
</style>
