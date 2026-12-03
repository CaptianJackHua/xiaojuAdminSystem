<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import {
  createEmptyDeviceRule,
  DEVICE_CAR_MODEL_OPTIONS,
  DEVICE_FIELD_OPTIONS,
  DEVICE_FIRMWARE_TYPE_OPTIONS,
  DEVICE_INTERFACE_OPTIONS,
  DEVICE_MAP_SDK_OPTIONS,
  DEVICE_OPERATOR_OPTIONS,
  DEVICE_PROTOCOL_OPTIONS,
  DEVICE_TERMINAL_TYPE_OPTIONS,
  DEVICE_UI_OPTIONS,
  getDeviceFirmwareLabel,
  getDeviceInterfaceLabel,
  getDeviceMapSdkLabel,
  getDeviceProtocolLabel,
  getDeviceUiLabel,
  splitConditionValues,
  toggleConditionValue
} from '@/device-rule/model'
import type { DeviceField, DeviceReport, DeviceRule, DeviceRuleCondition } from '@/device-rule/model'
import { deviceRuleState, evaluateDeviceRule, getDeviceRule, saveDeviceRule } from '@/device-rule/store'
import { hasPermission } from '@/system/auth'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

const draft = ref<DeviceRule>(createEmptyDeviceRule())
const isExisting = ref(false)
const saving = ref(false)
const priorityText = ref(String(draft.value.priority))
const previewDraftId = `DRAFT-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
const canManage = computed(() => hasPermission('device_rule.manage'))
const pageTitle = computed(() => isExisting.value ? '编辑设备规则' : '新建设备规则')

const reportForm = reactive({
  terminal_serial_number: '8611100001',
  car_model: 'D22',
  manufacturer_code: '02',
  vin: 'LJGO2024000001',
  imei: '860123450000001',
  supported_protocols: '4g, bluetooth'
})

const ruleEnabled = computed({
  get: () => draft.value.status === 1,
  set: (value: boolean) => { draft.value.status = value ? 1 : 0 }
})

const normalizedDraft = computed<DeviceRule>(() => ({
  ...draft.value,
  priority: Number(priorityText.value),
  conditions: draft.value.conditions.map((condition) => ({ ...condition })),
  output: { ...draft.value.output, firmware_types: [...draft.value.output.firmware_types] }
}))

const previewRule = computed<DeviceRule>(() => ({
  ...normalizedDraft.value,
  id: draft.value.id || previewDraftId
}))

const previewReport = computed<DeviceReport>(() => ({
  terminal_serial_number: reportForm.terminal_serial_number.trim(),
  car_model: reportForm.car_model.trim(),
  manufacturer_code: reportForm.manufacturer_code.trim(),
  vin: reportForm.vin.trim(),
  imei: reportForm.imei.trim(),
  supported_protocols: reportForm.supported_protocols
    .split(/[,，;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}))

const simulationCandidates = computed(() => [
  ...deviceRuleState.rules.filter((rule) => rule.id !== previewRule.value.id),
  previewRule.value
])

const evaluation = computed(() => evaluateDeviceRule(previewReport.value, simulationCandidates.value))

onLoad((options) => {
  const id = options?.id ? String(options.id) : ''
  const source = id ? getDeviceRule(id) : undefined
  const value = source ? clone(source) : createEmptyDeviceRule()
  draft.value = value
  isExisting.value = Boolean(source)
  priorityText.value = String(value.priority)
  if (id && !source) {
    uni.showToast({ title: '未找到原规则，已切换为新建', icon: 'none' })
  }
})

function onPriorityInput(event: any) {
  priorityText.value = String(event.detail.value)
}

function onStatusChange(event: any) {
  ruleEnabled.value = Boolean(event.detail.value)
}

function onDrivingChange(event: any) {
  draft.value.output.driving_data_enabled = Boolean(event.detail.value)
}

function onLocationChange(event: any) {
  draft.value.output.location_enabled = Boolean(event.detail.value)
}

function addCondition() {
  draft.value.conditions.push({ field: 'terminal_serial_number', operator: 'equals', value: '' })
}

function removeCondition(index: number) {
  draft.value.conditions.splice(index, 1)
}

function conditionPlaceholder(field: DeviceField) {
  const placeholders: Record<DeviceField, string> = {
    terminal_serial_number: '如 86111',
    car_model: '请选择下方车型或自由输入',
    manufacturer_code: '如 02',
    vin: '请输入车架号或片段',
    imei: '请输入 IMEI 或片段',
    supported_protocols: '如 4g'
  }
  return placeholders[field]
}

function conditionValueOptions(field: DeviceField): Array<{ value: string; label: string }> {
  if (field === 'car_model') return DEVICE_CAR_MODEL_OPTIONS
  if (field === 'manufacturer_code') return [{ value: '02', label: '02（天瑞）' }]
  if (field === 'supported_protocols') {
    return [{ value: '4g', label: '4G 能力' }, { value: 'bluetooth', label: '蓝牙能力' }]
  }
  return []
}

function onConditionValueSelect(condition: DeviceRuleCondition, event: any) {
  const option = conditionValueOptions(condition.field)[Number(event.detail.value)]
  if (option) condition.value = option.value
}

function isCarModelSelected(condition: DeviceRuleCondition, value: string) {
  return splitConditionValues(condition.value).includes(value)
}

function toggleCarModelValue(condition: DeviceRuleCondition, value: string) {
  condition.value = toggleConditionValue(condition.value, value)
}

const expandedCarModelIndex = ref(-1)
const carModelKeyword = ref('')

const filteredCarModelOptions = computed(() => {
  const keyword = carModelKeyword.value.trim().toLowerCase()
  if (!keyword) return DEVICE_CAR_MODEL_OPTIONS
  return DEVICE_CAR_MODEL_OPTIONS.filter((option) => option.label.toLowerCase().includes(keyword))
})

function toggleCarModelPanel(index: number) {
  if (expandedCarModelIndex.value === index) {
    expandedCarModelIndex.value = -1
    return
  }
  expandedCarModelIndex.value = index
  carModelKeyword.value = ''
}

function isFirmwareSelected(value: string) {
  return draft.value.output.firmware_types.includes(value)
}

function toggleFirmwareType(value: string) {
  const list = draft.value.output.firmware_types
  const index = list.indexOf(value)
  if (index >= 0) list.splice(index, 1)
  else list.push(value)
}

function onTerminalTypeSelect(event: any) {
  const option = DEVICE_TERMINAL_TYPE_OPTIONS[Number(event.detail.value)]
  if (option) draft.value.output.terminal_type = option.value
}

function onCarModelSelect(event: any) {
  const option = DEVICE_CAR_MODEL_OPTIONS[Number(event.detail.value)]
  if (option) draft.value.output.car_model = option.value
}

function validateBeforeSave() {
  const value = normalizedDraft.value
  if (!value.name.trim()) return '请输入规则名称'
  const text = priorityText.value.trim()
  const priority = Number(text)
  if (!text || !Number.isInteger(priority) || priority < 1 || priority > 999) {
    return '优先级须为 1 至 999 的整数'
  }
  if (!value.conditions.length) return '请至少添加一条匹配条件'
  if (value.conditions.some((condition) => !condition.field || !condition.operator || !condition.value.trim())) {
    return '请完整填写全部匹配条件'
  }
  const outputComplete = DEVICE_PROTOCOL_OPTIONS.some((option) => option.value === value.output.protocol)
    && DEVICE_UI_OPTIONS.some((option) => option.value === value.output.ui_template)
    && DEVICE_INTERFACE_OPTIONS.some((option) => option.value === value.output.interface_type)
    && DEVICE_MAP_SDK_OPTIONS.some((option) => option.value === value.output.map_sdk)
    && typeof value.output.terminal_type === 'string'
    && typeof value.output.car_model === 'string'
    && typeof value.output.driving_data_enabled === 'boolean'
    && typeof value.output.location_enabled === 'boolean'
  if (!outputComplete) return '请完整配置输出结果'
  return ''
}

function backToList() {
  uni.navigateBack({
    fail: () => uni.reLaunch({ url: '/pages/device-rule/list' })
  })
}

function submit() {
  if (!hasPermission('device_rule.manage')) {
    uni.showToast({ title: '没有设备规则管理权限', icon: 'none' })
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
  value.name = value.name.trim()
  value.conditions = value.conditions.map((condition) => ({ ...condition, value: condition.value.trim() }))
  const id = saveDeviceRule(value)
  draft.value.id = id
  isExisting.value = true
  uni.showToast({ title: '设备规则已保存', icon: 'success' })
  setTimeout(() => {
    saving.value = false
    backToList()
  }, 600)
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="device-rule-editor" />

    <view class="page">
      <view class="breadcrumb">
        <text>设备接入</text><text class="sep">/</text><text>设备规则</text><text class="sep">/</text><text class="cur">{{ pageTitle }}</text>
      </view>

      <view class="page-head">
        <view class="head-copy">
          <text class="page-title">{{ pageTitle }}</text>
          <text class="page-sub">独立草稿配置 · 右侧实时模拟首条命中结果 · 保存前不会修改列表数据</text>
        </view>
        <view class="head-btns">
          <wd-button plain size="small" @click="backToList">返回列表</wd-button>
          <wd-button v-if="canManage" type="primary" size="small" :loading="saving" @click="submit">保存规则</wd-button>
        </view>
      </view>

      <view class="workspace">
        <view class="config-scroll">
          <view class="config-content">
            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">基础信息</text>
                  <text class="card-sub">数值越大优先级越高，仅启用规则参与实时匹配</text>
                </view>
                <text class="draft-tag">{{ isExisting ? draft.id : '未保存草稿' }}</text>
              </view>
              <view class="form-body">
                <view class="form-item">
                  <text class="form-label required">规则名称</text>
                  <input v-model="draft.name" class="form-input" maxlength="80" placeholder="请输入规则名称" placeholder-style="color:rgba(0,0,0,.45)" />
                </view>
                <view class="form-grid">
                  <view class="form-item">
                    <text class="form-label required">优先级（1-999）</text>
                    <input :value="priorityText" class="form-input" type="number" placeholder="数值越大越优先" placeholder-style="color:rgba(0,0,0,.45)" @input="onPriorityInput" />
                    <text class="form-hint">多条规则同时满足时，首条命中优先级最高的规则。</text>
                  </view>
                  <view class="form-item">
                    <text class="form-label">启用状态</text>
                    <view class="switch-field">
                      <template v-if="canManage">
                        <switch :checked="ruleEnabled" color="#1677ff" @change="onStatusChange" />
                        <text class="status-text" :class="{ online: ruleEnabled }">{{ ruleEnabled ? '已启用' : '已停用' }}</text>
                      </template>
                      <text v-else class="status-text" :class="{ online: ruleEnabled }">{{ ruleEnabled ? '已启用' : '已停用' }}（只读）</text>
                    </view>
                    <text class="form-hint">停用后仍保留配置，但不参与设备上报匹配。</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">匹配条件</text>
                  <text class="card-sub">全部条件按 AND 关系同时满足才命中，支持协议列表逐项匹配</text>
                </view>
                <wd-button v-if="canManage" plain type="primary" size="small" @click="addCondition">+ 添加条件</wd-button>
              </view>
              <view class="form-body">
                <view v-if="!draft.conditions.length" class="empty-conditions">尚未配置条件，保存前至少添加一条。</view>
                <view v-for="(condition, index) in draft.conditions" :key="index" class="condition-block">
                  <view class="condition-head">
                    <text>条件 {{ index + 1 }}</text>
                    <text v-if="canManage" class="delete-link" @click="removeCondition(index)">删除</text>
                  </view>
                  <view class="condition-row">
                    <view class="condition-field">
                      <text class="condition-label">字段</text>
                      <view class="choice-list">
                        <view
                          v-for="option in DEVICE_FIELD_OPTIONS"
                          :key="option.value"
                          class="choice-chip field-chip"
                          :class="{ active: condition.field === option.value }"
                          @click="condition.field = option.value"
                        >{{ option.label }}</view>
                      </view>
                    </view>
                    <view class="condition-operator">
                      <text class="condition-label">匹配方式</text>
                      <view class="choice-list">
                        <view
                          v-for="option in DEVICE_OPERATOR_OPTIONS"
                          :key="option.value"
                          class="choice-chip operator-chip"
                          :class="{ active: condition.operator === option.value }"
                          @click="condition.operator = option.value"
                        >{{ option.label }}</view>
                      </view>
                    </view>
                    <view class="condition-value">
                      <text class="condition-label required">条件值</text>
                      <view class="value-select-row">
                        <input v-model="condition.value" class="form-input" :placeholder="conditionPlaceholder(condition.field)" placeholder-style="color:rgba(0,0,0,.45)" />
                        <picker
                          v-if="condition.field !== 'car_model' && conditionValueOptions(condition.field).length"
                          :range="conditionValueOptions(condition.field)"
                          range-key="label"
                          @change="onConditionValueSelect(condition, $event)"
                        >
                          <view class="picker-trigger">选择</view>
                        </picker>
                      </view>
                      <text v-if="conditionValueOptions(condition.field).length" class="form-hint">
                        {{ condition.field === 'car_model' ? '车型数量较多不做全量枚举，展开后点击勾选，多个车型为 OR 关系' : '支持从列表选择或直接输入' }}
                      </text>
                    </view>
                  </view>
                  <view v-if="condition.field === 'car_model'" class="selected-models">
                    <view class="model-panel-head">
                      <text class="condition-label">已选车型（{{ splitConditionValues(condition.value).length }}）</text>
                      <text class="model-panel-toggle" @click="toggleCarModelPanel(index)">
                        {{ expandedCarModelIndex === index ? '收起选择' : '展开选择车型' }}
                      </text>
                    </view>
                    <view v-if="splitConditionValues(condition.value).length" class="choice-list">
                      <view
                        v-for="value in splitConditionValues(condition.value)"
                        :key="value"
                        class="choice-chip suggestion-chip active"
                        @click="toggleCarModelValue(condition, value)"
                      >{{ value }}<text class="chip-close">×</text></view>
                    </view>
                    <view v-if="expandedCarModelIndex === index" class="model-panel-body">
                      <view class="model-search">
                        <wd-icon name="search" size="28rpx" color="rgba(0,0,0,.45)" />
                        <input v-model="carModelKeyword" class="model-search-input" placeholder="搜索车型名称" placeholder-style="color:rgba(0,0,0,.45)" />
                      </view>
                      <scroll-view scroll-y class="model-list">
                        <view
                          v-for="option in filteredCarModelOptions"
                          :key="option.value"
                          class="model-option"
                          :class="{ selected: isCarModelSelected(condition, option.value) }"
                          @click="toggleCarModelValue(condition, option.value)"
                        >
                          <text class="model-option-label">{{ option.label }}</text>
                          <view class="model-check" :class="{ checked: isCarModelSelected(condition, option.value) }">
                            <wd-icon v-if="isCarModelSelected(condition, option.value)" name="check" size="26rpx" color="#fff" />
                          </view>
                        </view>
                        <view v-if="!filteredCarModelOptions.length" class="model-empty">没有匹配的车型</view>
                      </scroll-view>
                    </view>
                  </view>
                  <view v-if="index < draft.conditions.length - 1" class="and-divider"><text>AND</text></view>
                </view>
              </view>
            </view>

            <view class="form-card">
              <view class="card-head">
                <view>
                  <text class="card-title">输出结果</text>
                  <text class="card-sub">命中后返回完整设备决策，未命中任何规则时使用 IoT 默认配置</text>
                </view>
              </view>
              <view class="form-body">
                <view class="form-item">
                  <text class="form-label required">通信协议</text>
                  <view class="choice-list">
                    <view
                      v-for="option in DEVICE_PROTOCOL_OPTIONS"
                      :key="option.value"
                      class="choice-chip output-chip"
                      :class="{ active: draft.output.protocol === option.value }"
                      @click="draft.output.protocol = option.value"
                    >{{ option.label }}</view>
                  </view>
                </view>
                <view class="form-item">
                  <text class="form-label required">UI 模板</text>
                  <view class="choice-list">
                    <view
                      v-for="option in DEVICE_UI_OPTIONS"
                      :key="option.value"
                      class="choice-chip output-chip"
                      :class="{ active: draft.output.ui_template === option.value }"
                      @click="draft.output.ui_template = option.value"
                    >{{ option.label }}</view>
                  </view>
                </view>
                <view class="form-item">
                  <text class="form-label">设备类型</text>
                  <view class="form-grid">
                    <view class="form-item">
                      <text class="form-label">终端类型</text>
                      <view class="value-select-row">
                        <input v-model="draft.output.terminal_type" class="form-input" placeholder="选择或输入终端类型" placeholder-style="color:rgba(0,0,0,.45)" />
                        <picker :range="DEVICE_TERMINAL_TYPE_OPTIONS" range-key="label" @change="onTerminalTypeSelect">
                          <view class="picker-trigger">选择</view>
                        </picker>
                      </view>
                    </view>
                    <view class="form-item">
                      <text class="form-label">车型</text>
                      <view class="value-select-row">
                        <input v-model="draft.output.car_model" class="form-input" placeholder="选择或输入车型" placeholder-style="color:rgba(0,0,0,.45)" />
                        <picker :range="DEVICE_CAR_MODEL_OPTIONS" range-key="label" @change="onCarModelSelect">
                          <view class="picker-trigger">选择</view>
                        </picker>
                      </view>
                    </view>
                  </view>
                  <text class="form-hint device-type-hint">两组数据相互独立，留空表示不指定</text>
                </view>
                <view class="form-item">
                  <text class="form-label required">接口类型</text>
                  <view class="choice-list">
                    <view
                      v-for="option in DEVICE_INTERFACE_OPTIONS"
                      :key="option.value"
                      class="choice-chip output-chip"
                      :class="{ active: draft.output.interface_type === option.value }"
                      @click="draft.output.interface_type = option.value"
                    >{{ option.label }}</view>
                  </view>
                  <view v-if="draft.output.interface_type === 'new'" class="firmware-block">
                    <text class="condition-label">固件类型（可多选）</text>
                    <view class="choice-list">
                      <view
                        v-for="option in DEVICE_FIRMWARE_TYPE_OPTIONS"
                        :key="option.value"
                        class="choice-chip firmware-chip"
                        :class="{ active: isFirmwareSelected(option.value) }"
                        @click="toggleFirmwareType(option.value)"
                      >{{ option.label }}</view>
                    </view>
                    <text class="form-hint">固件信息 0x37 生效；未勾选表示不限定固件类型。</text>
                  </view>
                  <text v-else class="form-hint">固件版本查询 0x1C 不区分固件类型，切换为固件信息 0x37 后可勾选。</text>
                </view>
                <view class="form-item">
                  <text class="form-label required">地图 SDK</text>
                  <view class="choice-list">
                    <view
                      v-for="option in DEVICE_MAP_SDK_OPTIONS"
                      :key="option.value"
                      class="choice-chip output-chip"
                      :class="{ active: draft.output.map_sdk === option.value }"
                      @click="draft.output.map_sdk = option.value"
                    >{{ option.label }}</view>
                  </view>
                </view>
                <view class="form-grid switch-grid">
                  <view class="form-item">
                    <text class="form-label">行驶数据</text>
                    <view class="switch-field">
                      <switch :checked="draft.output.driving_data_enabled" color="#1677ff" @change="onDrivingChange" />
                      <text class="status-text" :class="{ online: draft.output.driving_data_enabled }">{{ draft.output.driving_data_enabled ? '开启' : '关闭' }}</text>
                    </view>
                  </view>
                  <view class="form-item">
                    <text class="form-label">车辆定位</text>
                    <view class="switch-field">
                      <switch :checked="draft.output.location_enabled" color="#1677ff" @change="onLocationChange" />
                      <text class="status-text" :class="{ online: draft.output.location_enabled }">{{ draft.output.location_enabled ? '开启' : '关闭' }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>

            <view class="config-footer">
              <text>当前修改仅作用于独立草稿，保存后写入设备规则列表。</text>
              <wd-button v-if="canManage" type="primary" size="small" :loading="saving" @click="submit">保存并返回列表</wd-button>
            </view>
          </view>
        </view>

        <view class="preview-column">
          <view class="preview-config">
            <view class="preview-heading">
              <view>
                <text class="preview-title">实时规则模拟</text>
                <text class="preview-sub">修改草稿或上报信息后自动重新匹配</text>
              </view>
              <text class="live-tag">DRAFT</text>
            </view>

            <view class="context-grid">
              <view class="context-item context-item--full">
                <text class="context-label">终端序列号 SN</text>
                <input v-model="reportForm.terminal_serial_number" class="context-input" placeholder="如 8611100001" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">车型</text>
                <input v-model="reportForm.car_model" class="context-input" placeholder="如 D22" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item">
                <text class="context-label">车辆厂商编码</text>
                <input v-model="reportForm.manufacturer_code" class="context-input" placeholder="如 02" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">车架号 VIN</text>
                <input v-model="reportForm.vin" class="context-input" placeholder="请输入车架号" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">设备 IMEI</text>
                <input v-model="reportForm.imei" class="context-input" placeholder="请输入设备 IMEI" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
              <view class="context-item context-item--full">
                <text class="context-label">支持协议列表</text>
                <input v-model="reportForm.supported_protocols" class="context-input" placeholder="多个协议用逗号分隔，如 4g, bluetooth" placeholder-style="color:rgba(0,0,0,.45)" />
              </view>
            </view>

            <view class="match-result" :class="{ fallback: !evaluation.matched }">
              <view class="match-dot" />
              <view class="match-copy">
                <text class="match-title">{{ evaluation.matched ? '命中规则' : 'IoT 兜底' }}</text>
                <text class="match-name">{{ evaluation.rule_name }}</text>
                <text v-if="evaluation.matched" class="match-id">规则 ID：{{ evaluation.rule_id }}</text>
              </view>
            </view>

            <view class="result-heading">完整输出结果</view>
            <view class="result-list">
              <view class="result-row">
                <text class="result-label">通信协议</text>
                <text class="result-value protocol-value">{{ getDeviceProtocolLabel(evaluation.output.protocol) }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">UI 模板</text>
                <text class="result-value">{{ getDeviceUiLabel(evaluation.output.ui_template) }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">终端类型</text>
                <text class="result-value">{{ evaluation.output.terminal_type || '未指定' }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">车型</text>
                <text class="result-value">{{ evaluation.output.car_model || '未指定' }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">接口类型</text>
                <text class="result-value">{{ getDeviceInterfaceLabel(evaluation.output.interface_type) }}</text>
              </view>
              <view v-if="evaluation.output.interface_type === 'new'" class="result-row">
                <text class="result-label">固件类型</text>
                <text class="result-value">{{ evaluation.output.firmware_types.length ? evaluation.output.firmware_types.map((item) => getDeviceFirmwareLabel(item)).join('、') : '未限定' }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">地图 SDK</text>
                <text class="result-value">{{ getDeviceMapSdkLabel(evaluation.output.map_sdk) }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">行驶数据</text>
                <text class="result-value" :class="{ enabled: evaluation.output.driving_data_enabled }">{{ evaluation.output.driving_data_enabled ? '开启' : '关闭' }}</text>
              </view>
              <view class="result-row">
                <text class="result-label">车辆定位</text>
                <text class="result-value" :class="{ enabled: evaluation.output.location_enabled }">{{ evaluation.output.location_enabled ? '开启' : '关闭' }}</text>
              </view>
            </view>

            <text class="simulation-note">已有规则以当前草稿替换同 ID 已保存规则；新规则使用临时 ID 加入候选，并始终按优先级降序取首条命中。</text>
            <text class="preview-id">{{ isExisting ? '当前规则 ID' : '独立临时模拟 ID' }}：{{ previewRule.id }}</text>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
$primary: #1677ff;
$primary-hover: #4096ff;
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

.page { height: 100vh; min-height: 700px; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; background: $bg-page; }
.breadcrumb { flex-shrink: 0; display: flex; gap: 6rpx; color: $muted; font-size: 24rpx; .sep { color: $muted; } .cur { color: $text-main; } }
.page-head { flex-shrink: 0; display: flex; align-items: flex-start; justify-content: space-between; gap: 20rpx; margin: 24rpx 0 20rpx; }
.head-copy { min-width: 0; }
.page-title { display: block; color: $text-main; font-size: 44rpx; font-weight: 700; }
.page-sub { display: block; margin-top: 10rpx; color: $muted; font-size: 24rpx; }
.head-btns { flex-shrink: 0; display: flex; gap: 14rpx; }
.workspace { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr) 440px; gap: 22rpx; align-items: start; }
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
.form-label { display: block; margin-bottom: 9rpx; color: $text-2; font-size: 22rpx; font-weight: 500; }
.required::before { content: '*'; margin-right: 5rpx; color: $error; }
.form-input { width: 100%; height: 60rpx; padding: 0 14rpx; box-sizing: border-box; color: $text-main; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; font-size: 24rpx; }
.form-hint { display: block; margin-top: 9rpx; color: $muted; font-size: 19rpx; line-height: 1.5; }
.choice-list { display: flex; flex-wrap: wrap; gap: 10rpx; }
.choice-chip { min-height: 52rpx; padding: 0 16rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: $text-2; background: #fff; border: 2rpx solid $rule; border-radius: 12rpx; font-size: 22rpx; cursor: pointer; transition: color .15s, border-color .15s; &:hover { color: $primary-hover; border-color: $primary-hover; } &.active { color: $primary; background: $primary-light; border-color: $primary; font-weight: 500; } }
.switch-field { min-height: 60rpx; padding: 0 14rpx; box-sizing: border-box; display: flex; align-items: center; gap: 14rpx; border: 2rpx solid $rule; border-radius: 12rpx; }
.status-text { color: $muted; font-size: 23rpx; &.online { color: $success; } }
.empty-conditions { padding: 28rpx; color: $muted; background: $bg-secondary; border: 2rpx dashed $rule; border-radius: 12rpx; font-size: 22rpx; text-align: center; }
.condition-block { padding: 16rpx; background: $bg-secondary; border: 2rpx solid $split; border-radius: 12rpx; }
.condition-block + .condition-block { margin-top: 16rpx; }
.condition-head { margin-bottom: 14rpx; display: flex; align-items: center; justify-content: space-between; color: $text-2; font-size: 22rpx; font-weight: 500; }
.delete-link { color: $error; font-size: 21rpx; font-weight: 400; cursor: pointer; }
.condition-row { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(260rpx, .8fr); gap: 16rpx; }
.condition-field { grid-column: 1 / -1; min-width: 0; }
.condition-operator, .condition-value { min-width: 0; }
.condition-label { display: block; margin-bottom: 9rpx; color: $text-2; font-size: 21rpx; font-weight: 500; }
.field-chip { min-width: 150rpx; flex: 1; padding: 0 10rpx; font-size: 20rpx; }
.operator-chip { flex: 1; padding: 0 10rpx; font-size: 20rpx; }
.value-select-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10rpx; align-items: center; }
.picker-trigger { height: 60rpx; padding: 0 20rpx; box-sizing: border-box; display: flex; align-items: center; justify-content: center; color: $primary; background: $primary-light; border: 2rpx solid #91caff; border-radius: 12rpx; font-size: 22rpx; white-space: nowrap; cursor: pointer; }
.device-type-hint { margin-top: 10rpx; }
.selected-models { margin-top: 12rpx; padding-top: 12rpx; border-top: 2rpx solid $split; }
.chip-close { margin-left: 6rpx; color: $primary; font-size: 20rpx; }
.suggestion-chip { min-height: 44rpx; color: $text-2; background: #fff; font-size: 19rpx; }
.firmware-block { margin-top: 14rpx; padding-top: 14rpx; border-top: 2rpx solid $split; }
.firmware-chip { min-height: 46rpx; flex: 1; min-width: 210rpx; font-size: 19rpx; }
.model-panel-head { margin-bottom: 10rpx; display: flex; align-items: center; justify-content: space-between; gap: 14rpx; }
.model-panel-toggle { color: $primary; font-size: 21rpx; cursor: pointer; }
.model-panel-body { margin-top: 12rpx; padding: 12rpx; background: #fff; border: 2rpx solid $split; border-radius: 12rpx; }
.model-search { margin-bottom: 10rpx; padding: 0 12rpx; height: 56rpx; display: flex; align-items: center; gap: 8rpx; background: $bg-secondary; border: 2rpx solid $rule; border-radius: 10rpx; box-sizing: border-box; }
.model-search-input { flex: 1; min-width: 0; height: 100%; color: $text-main; font-size: 22rpx; }
.model-list { max-height: 340rpx; }
.model-option { min-height: 56rpx; padding: 8rpx 10rpx; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; border-bottom: 2rpx solid $split; box-sizing: border-box; cursor: pointer; }
.model-option.selected { background: $primary-light; }
.model-option-label { color: $text-main; font-size: 21rpx; line-height: 1.45; }
.model-check { width: 30rpx; height: 30rpx; flex-shrink: 0; display: flex; align-items: center; justify-content: center; border: 2rpx solid $rule; border-radius: 6rpx; }
.model-check.checked { background: $primary; border-color: $primary; }
.model-empty { padding: 30rpx 0; color: $muted; font-size: 21rpx; text-align: center; }
.and-divider { height: 40rpx; margin-bottom: -16rpx; display: flex; align-items: flex-end; justify-content: center; position: relative; color: $primary; font-size: 18rpx; font-weight: 600; letter-spacing: 2rpx; }
.output-chip { flex: 1; min-width: 160rpx; }
.switch-grid { margin-top: 20rpx; padding-top: 20rpx; border-top: 2rpx solid $split; }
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
.match-result { margin-top: 14px; padding: 12px; display: flex; align-items: flex-start; gap: 9px; color: $success; background: #f6ffed; border: 1px solid #b7eb8f; border-radius: 6px; &.fallback { color: $primary; background: $primary-light; border-color: #91caff; } }
.match-dot { width: 7px; height: 7px; flex-shrink: 0; margin-top: 4px; background: currentColor; border-radius: 50%; }
.match-copy { flex: 1; min-width: 0; }
.match-title { display: block; font-size: 12px; font-weight: 600; }
.match-name { display: block; margin-top: 4px; color: $text-main; font-size: 12px; line-height: 1.45; }
.match-id { display: block; margin-top: 4px; color: $muted; font-size: 10px; word-break: break-all; }
.result-heading { margin: 16px 0 8px; color: $text-main; font-size: 12px; font-weight: 600; }
.result-list { overflow: hidden; border: 1px solid $split; border-radius: 6px; }
.result-row { min-height: 38px; padding: 8px 10px; box-sizing: border-box; display: flex; align-items: center; justify-content: space-between; gap: 12px; border-bottom: 1px solid $split; &:last-child { border-bottom: 0; } }
.result-label { color: $muted; font-size: 11px; }
.result-value { color: $text-main; font-size: 11px; font-weight: 500; text-align: right; &.enabled { color: $success; } }
.protocol-value { color: $primary; }
.simulation-note { display: block; margin-top: 12px; color: $muted; font-size: 10px; line-height: 1.55; }
.preview-id { display: block; margin-top: 9px; overflow: hidden; color: $muted; font-size: 9px; text-align: center; text-overflow: ellipsis; white-space: nowrap; }

@media (max-width: 1200px) {
  .page { height: auto; min-height: 100vh; display: block; overflow: visible; }
  .workspace { display: flex; flex-direction: column; }
  .config-scroll { width: 100%; height: auto; overflow: visible; padding-right: 0; }
  .preview-column { width: 100%; height: auto; position: static; overflow: visible; padding: 0 0 24px; }
  .preview-config { width: 100%; box-sizing: border-box; }
}

@media (max-width: 640px) {
  .page-head { flex-direction: column; }
  .head-btns { width: 100%; justify-content: flex-end; }
  .form-grid, .condition-row { grid-template-columns: 1fr; }
  .condition-field { grid-column: auto; }
  .config-footer { align-items: flex-start; flex-direction: column; }
}
</style>
