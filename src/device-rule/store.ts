import { reactive, watch } from 'vue'
import {
  createDefaultDeviceOutput,
  createMockDeviceRules,
  DeviceMatchOperator,
  DeviceReport,
  DeviceRule,
  DeviceRuleCondition,
  DeviceRuleEvaluation,
  formatDeviceRuleTime,
  splitConditionValues
} from './model'

const STORAGE_KEY = 'xj-device-rule-demo-v1'

export interface DeviceRuleState {
  rules: DeviceRule[]
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function normalizeRule(rule: DeviceRule): DeviceRule {
  const output = rule.output || createDefaultDeviceOutput()
  const cachedProtocol = (output as { protocol?: string }).protocol
  return {
    ...rule,
    priority: Number(rule.priority) || 0,
    status: rule.status === 1 ? 1 : 0,
    conditions: Array.isArray(rule.conditions) ? rule.conditions : [],
    output: {
      protocol: cachedProtocol === 'bluetooth' ? 'd22' : cachedProtocol === 'bodyguard' || cachedProtocol === 'd22' ? cachedProtocol : 'iot',
      ui_template: output.ui_template === 'd22_legacy' ? 'd22_legacy' : 'standard',
      terminal_type: typeof output.terminal_type === 'string' ? output.terminal_type : '',
      car_model: typeof output.car_model === 'string' ? output.car_model : '',
      interface_type: output.interface_type === 'new' ? 'new' : 'legacy',
      firmware_types: Array.isArray(output.firmware_types) ? output.firmware_types.filter((item) => typeof item === 'string') : [],
      map_sdk: output.map_sdk === 'erya' ? 'erya' : 'yilian',
      driving_data_enabled: output.driving_data_enabled !== false,
      location_enabled: output.location_enabled !== false
    }
  }
}

function loadState(): DeviceRuleState {
  try {
    const cached = uni.getStorageSync(STORAGE_KEY)
    if (cached) {
      const parsed = typeof cached === 'string' ? JSON.parse(cached) : cached
      if (Array.isArray(parsed?.rules)) {
        return { rules: parsed.rules.map((rule: DeviceRule) => normalizeRule(rule)) }
      }
    }
  } catch { /* 缓存异常时使用初始规则 */ }
  return { rules: createMockDeviceRules() }
}

export const deviceRuleState = reactive<DeviceRuleState>(loadState())

watch(deviceRuleState, (value) => {
  try { uni.setStorageSync(STORAGE_KEY, JSON.stringify(value)) } catch { /* 忽略存储失败 */ }
}, { deep: true })

export function getDeviceRule(id: string) {
  return deviceRuleState.rules.find((rule) => rule.id === id)
}

export function saveDeviceRule(draft: DeviceRule) {
  const value = clone(draft)
  const now = formatDeviceRuleTime()
  if (!value.id) {
    value.id = `DR-${Date.now()}`
    value.created_at = now
  }
  value.updated_at = now
  const index = deviceRuleState.rules.findIndex((rule) => rule.id === value.id)
  if (index === -1) deviceRuleState.rules.push(value)
  else deviceRuleState.rules[index] = value
  return value.id
}

export function toggleDeviceRule(id: string) {
  const rule = getDeviceRule(id)
  if (!rule) return
  rule.status = rule.status === 1 ? 0 : 1
  rule.updated_at = formatDeviceRuleTime()
}

function matchValue(actual: string, expected: string, operator: DeviceMatchOperator) {
  if (!expected) return false
  if (operator === 'equals') return actual === expected
  if (operator === 'not_equals') return actual !== expected
  if (operator === 'prefix') return actual.startsWith(expected)
  if (operator === 'contains') return actual.includes(expected)
  if (operator === 'not_contains') return !actual.includes(expected)
  return false
}

function matchCondition(condition: DeviceRuleCondition, report: DeviceReport) {
  const expected = condition.value.trim()
  if (condition.field === 'supported_protocols') {
    const results = report.supported_protocols.map((item) =>
      matchValue(item.trim().toLowerCase(), expected.toLowerCase(), condition.operator)
    )
    return condition.operator === 'not_equals' || condition.operator === 'not_contains'
      ? results.every(Boolean)
      : results.some(Boolean)
  }
  if (condition.field === 'car_model') {
    const values = splitConditionValues(expected)
    if (!values.length) return false
    const actual = report.car_model.trim()
    const results = values.map((value) => matchValue(actual, value, condition.operator))
    return condition.operator === 'not_equals' || condition.operator === 'not_contains'
      ? results.every(Boolean)
      : results.some(Boolean)
  }
  return matchValue(report[condition.field].trim(), expected, condition.operator)
}

export function evaluateDeviceRule(
  report: DeviceReport,
  candidates: DeviceRule[] = deviceRuleState.rules
): DeviceRuleEvaluation {
  const sorted = candidates
    .filter((rule) => rule.status === 1)
    .slice()
    .sort((left, right) => right.priority - left.priority || right.updated_at.localeCompare(left.updated_at) || left.id.localeCompare(right.id))

  for (const rule of sorted) {
    if (rule.conditions.length && rule.conditions.every((condition) => matchCondition(condition, report))) {
      return {
        matched: true,
        rule_id: rule.id,
        rule_name: rule.name,
        output: clone(rule.output)
      }
    }
  }

  return {
    matched: false,
    rule_id: '',
    rule_name: '未命中自定义规则，使用默认配置',
    output: createDefaultDeviceOutput()
  }
}
