export type DeviceProtocol = 'iot' | 'bodyguard' | 'd22'
export type DeviceUiTemplate = 'standard' | 'd22_legacy'
export type DeviceInterfaceType = 'legacy' | 'new'
export type DeviceMapSdk = 'yilian' | 'erya'
export type DeviceField = 'terminal_serial_number' | 'car_model' | 'manufacturer_code' | 'vin' | 'imei' | 'supported_protocols'
export type DeviceMatchOperator = 'equals' | 'not_equals' | 'prefix' | 'contains' | 'not_contains'

export interface DeviceReport {
  terminal_serial_number: string
  car_model: string
  manufacturer_code: string
  vin: string
  imei: string
  supported_protocols: string[]
}

export interface DeviceRuleCondition {
  field: DeviceField
  operator: DeviceMatchOperator
  value: string
}

export interface DeviceDecisionOutput {
  protocol: DeviceProtocol
  ui_template: DeviceUiTemplate
  terminal_type: string
  car_model: string
  interface_type: DeviceInterfaceType
  firmware_types: string[]
  map_sdk: DeviceMapSdk
  driving_data_enabled: boolean
  location_enabled: boolean
}

export interface DeviceRule {
  id: string
  name: string
  priority: number
  status: 0 | 1
  conditions: DeviceRuleCondition[]
  output: DeviceDecisionOutput
  created_at: string
  updated_at: string
}

export interface DeviceRuleEvaluation {
  matched: boolean
  rule_id: string
  rule_name: string
  output: DeviceDecisionOutput
}

export const DEVICE_PROTOCOL_OPTIONS: Array<{ value: DeviceProtocol; label: string }> = [
  { value: 'bodyguard', label: '保镖协议' },
  { value: 'iot', label: 'IoT 协议' },
  { value: 'd22', label: 'D22 协议' }
]

export const DEVICE_UI_OPTIONS: Array<{ value: DeviceUiTemplate; label: string }> = [
  { value: 'standard', label: '常规 UI' },
  { value: 'd22_legacy', label: 'D22 老版 UI' }
]

export const DEVICE_TERMINAL_TYPE_OPTIONS = [
  'RX_YB', 'XGB_YX', 'EBR-H1', 'D21_XGB_YX', 'Z65-B2-001', 'XGB_XYR',
  'D25', 'D23', 'SKERT', 'XGB_TR', 'XGB_QO', 'XGB_XYR_BB', 'XGB_XYR_QO',
  'XGB_XYR_TR', 'D22', 'BaoBiao', 'D15', 'D21'
].map((value) => ({ value, label: value }))

export const DEVICE_CAR_MODEL_OPTIONS = [
  '极光A10(2.0)-MKZ-SK', '极光A20(2.0)-MKG-SPH', '极光A12(2.0)-MKZ-SK',
  '极光A12(2.0)-MKZ-SPH', 'N1MNZ-E32T动力智享XSKT', 'N1MNZ-E32竞速智享版XSPHT(Li)',
  'N1MNG-E32AT动力智享XSKT', 'N1MNC-J20爬坡王智享XSPH', 'N1MNZ-E32竞速智享版XSPT',
  'N1MNZ-E32AT动力智享XSKT', 'Q9MYZ-E32劲远智享版SKT', '瀚海Q2.0-聚能-NFC-O',
  '瀚海Q2.0-聚能-NFC(GD)-O', '瀚海Q2.0-极速版/智控-NFC-O', '可乐'
].map((value) => ({ value, label: value }))

export const DEVICE_INTERFACE_OPTIONS: Array<{ value: DeviceInterfaceType; label: string }> = [
  { value: 'legacy', label: '固件版本查询 0x1C' },
  { value: 'new', label: '固件信息 0x37' }
]

export const DEVICE_MAP_SDK_OPTIONS: Array<{ value: DeviceMapSdk; label: string }> = [
  { value: 'yilian', label: '亿连' },
  { value: 'erya', label: '尔雅' }
]

export const DEVICE_FIRMWARE_TYPE_OPTIONS = [
  { value: '0x00', label: '0x00=ICM 仪表' },
  { value: '0x01', label: '0x01=IOT T-box' },
  { value: '0x02', label: '0x02=MCU 控制器' },
  { value: '0x03', label: '0x03=BMS 电池管理系统' },
  { value: '0x04', label: '0x04=ABS 防抱死' },
  { value: '0x05', label: '0x05=RDR 毫米波雷达' },
  { value: '0x06', label: '0x06=CHG 车载充电器' },
  { value: '0x07', label: '0x07=LCU 灯光控制' },
  { value: '0x08', label: '0x08=ISW 手把件控制' },
  { value: '0x09', label: '0x09=NCM NFC/钥匙' },
  { value: '0x0A', label: '0x0A=ESL 电子龙头锁' },
  { value: '0x0B', label: '0x0B=蓝牙报警器' },
  { value: '0x0C', label: '0x0C=T-Box Ble' },
  { value: '0x0D', label: '0x0D=T-Box Modem' },
  { value: '0x0E', label: '0x0E=仪表 Soc' }
]

export const DEVICE_FIELD_OPTIONS: Array<{ value: DeviceField; label: string }> = [
  { value: 'terminal_serial_number', label: '终端序列号' },
  { value: 'car_model', label: '车型编码' },
  { value: 'manufacturer_code', label: '车辆厂商编码' },
  { value: 'vin', label: '车架号' },
  { value: 'imei', label: '设备 IMEI' },
  { value: 'supported_protocols', label: '支持协议列表' }
]

export const DEVICE_OPERATOR_OPTIONS: Array<{ value: DeviceMatchOperator; label: string }> = [
  { value: 'equals', label: '等于' },
  { value: 'not_equals', label: '不等于' },
  { value: 'prefix', label: '前缀匹配' },
  { value: 'contains', label: '包含' },
  { value: 'not_contains', label: '不包含' }
]

export function getDeviceProtocolLabel(value: DeviceProtocol) {
  return DEVICE_PROTOCOL_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceUiLabel(value: DeviceUiTemplate) {
  return DEVICE_UI_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceFieldLabel(value: DeviceField) {
  return DEVICE_FIELD_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceOperatorLabel(value: DeviceMatchOperator) {
  return DEVICE_OPERATOR_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceInterfaceLabel(value: DeviceInterfaceType) {
  return DEVICE_INTERFACE_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceMapSdkLabel(value: DeviceMapSdk) {
  return DEVICE_MAP_SDK_OPTIONS.find((item) => item.value === value)?.label || value
}

export function getDeviceFirmwareLabel(value: string) {
  return DEVICE_FIRMWARE_TYPE_OPTIONS.find((item) => item.value === value)?.label || value
}

export function splitConditionValues(value: string) {
  return value
    .split(/[,，;；\n]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function toggleConditionValue(value: string, target: string) {
  const values = splitConditionValues(value)
  const index = values.indexOf(target)
  if (index >= 0) values.splice(index, 1)
  else values.push(target)
  return values.join(',')
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function formatDeviceRuleTime(value: number | Date = Date.now()) {
  const date = value instanceof Date ? value : new Date(value)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function createDefaultDeviceOutput(): DeviceDecisionOutput {
  return {
    protocol: 'iot',
    ui_template: 'standard',
    terminal_type: '',
    car_model: '',
    interface_type: 'legacy',
    firmware_types: [],
    map_sdk: 'yilian',
    driving_data_enabled: true,
    location_enabled: true
  }
}

export function createEmptyDeviceRule(): DeviceRule {
  const now = formatDeviceRuleTime()
  return {
    id: '',
    name: '',
    priority: 50,
    status: 1,
    conditions: [{ field: 'terminal_serial_number', operator: 'prefix', value: '' }],
    output: createDefaultDeviceOutput(),
    created_at: now,
    updated_at: now
  }
}

export function createMockDeviceRules(): DeviceRule[] {
  const now = Date.now()
  const base = createEmptyDeviceRule()
  return [
    {
      ...base,
      id: 'DR-SN-4G',
      name: '86111 设备支持 4G 例外',
      priority: 100,
      conditions: [
        { field: 'terminal_serial_number', operator: 'prefix', value: '86111' },
        { field: 'supported_protocols', operator: 'contains', value: '4g' }
      ],
      output: createDefaultDeviceOutput(),
      created_at: formatDeviceRuleTime(now - 4000),
      updated_at: formatDeviceRuleTime(now - 4000)
    },
    {
      ...base,
      id: 'DR-SN-BT',
      name: '86111 纯蓝牙电动车',
      priority: 90,
      conditions: [{ field: 'terminal_serial_number', operator: 'prefix', value: '86111' }],
      output: {
        ...createDefaultDeviceOutput(),
        protocol: 'd22',
        driving_data_enabled: false,
        location_enabled: false
      },
      created_at: formatDeviceRuleTime(now - 3000),
      updated_at: formatDeviceRuleTime(now - 3000)
    },
    {
      ...base,
      id: 'DR-D22-UI',
      name: 'D22 老版界面适配',
      priority: 80,
      conditions: [{ field: 'car_model', operator: 'equals', value: 'D22' }],
      output: {
        ...createDefaultDeviceOutput(),
        ui_template: 'd22_legacy',
        terminal_type: 'D22',
        car_model: 'D22'
      },
      created_at: formatDeviceRuleTime(now - 2000),
      updated_at: formatDeviceRuleTime(now - 2000)
    },
    {
      ...base,
      id: 'DR-TR-BT',
      name: '天瑞厂商 D22 通信',
      priority: 70,
      conditions: [{ field: 'manufacturer_code', operator: 'equals', value: '02' }],
      output: { ...createDefaultDeviceOutput(), protocol: 'd22' },
      created_at: formatDeviceRuleTime(now - 1000),
      updated_at: formatDeviceRuleTime(now - 1000)
    }
  ]
}
