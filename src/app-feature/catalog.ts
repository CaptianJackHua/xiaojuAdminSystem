export interface FeatureOption {
  name: string
  shown: boolean
}

export interface Feature {
  name: string
  // 存在（静态，初始化时决定该角色下是否有此功能项）
  ownerHas: boolean
  guestHas: boolean
  // 展示（开关控制，初始=存在）
  ownerShown: boolean
  guestShown: boolean
  options?: FeatureOption[]
}

export interface Category {
  id: string
  name: string
  features: Feature[]
}

function f(name: string, ownerHas: boolean, guestHas: boolean, options?: FeatureOption[]): Feature {
  return { name, ownerHas, guestHas, ownerShown: ownerHas, guestShown: guestHas, options }
}

function mk(names: string[], shownCount: number): FeatureOption[] {
  return names.map((n, i) => ({ name: n, shown: i < shownCount }))
}

function mk6(base = '音效', shownCount = 0): FeatureOption[] {
  return Array.from({ length: 6 }, (_, i) => ({ name: `${base}${i + 1}`, shown: i < shownCount }))
}

// 全量功能清单：车主/非车主是否展示，可选项默认勾选情况
export function createFeatureCategories(): Category[] {
  return [
    {
      id: 'vehicle',
      name: '车辆控制',
      features: [
        f('寻车', true, true),
        f('上下电', true, true),
        f('座垫锁', true, true),
        f('手动锁车', true, true),
        f('分享用车', true, false),
        f('空调控制', true, false),
        f('升窗', true, false),
        f('NFC 控车', true, false),
        f('密码控车', true, false),
        f('感应控车', true, false),
        f('无感控车', true, false),
        f('NFC 学卡', true, false),
        f('NFC 删除', true, false)
      ]
    },
    {
      id: 'status',
      name: '车辆状态',
      features: [
        f('骑行统计', true, false),
        f('车辆定位', true, true),
        f('电池属性', true, false),
        f('电池电压', true, true),
        f('车辆状态', true, true),
        f('蓝牙连接', true, true)
      ]
    },
    {
      id: 'light',
      name: '灯光设置',
      features: [
        f('自动大灯开启时间', true, false),
        f('延迟关闭大灯', true, false),
        f('背光设置', true, false),
        f('转向灯自动回位', true, false),
        f('报警灯开关状态', true, false)
      ]
    },
    {
      id: 'meter',
      name: '仪表设置',
      features: [
        f('多媒体蓝牙', true, false),
        f('导航设置', true, false),
        f('导航设置-当前导航', true, false),
        f('导航设置-路线偏好', true, false),
        f('导航设置-避让', true, false),
        f('第三方应用通知', true, false),
        f('环境天气信息', true, false)
      ]
    },
    {
      id: 'sound',
      name: '音效设置',
      features: [
        f('全部声音控制', true, false),
        f('报警开关状态', true, true),
        f('自定义铃声', true, false, mk6('铃声', 0)),
        f('开机音效设置', true, false, mk(['经典', '轻快', '提示音', '音效4', '音效5', '音效6'], 3)),
        f('关机音效设置', true, false, mk(['经典', '轻快', '音效3', '音效4', '音效5', '音效6'], 2)),
        f('设防音效设置', true, true, mk6('设防音', 2)),
        f('撤防音效设置', true, true, mk6('撤防音', 2)),
        f('报警音效设置', true, true, mk6('报警音', 2)),
        f('寻车音效设置', true, true, mk6('寻车音', 2)),
        f('超速提示音效设置', true, false, mk(['蜂鸣', '语音', '音效3', '音效4', '音效5', '音效6'], 2)),
        f('低电量提示音效设置', true, true, mk(['提示音', '音效2', '音效3', '音效4', '音效5', '音效6'], 1)),
        f('转向提示音效设置', true, true, mk(['经典', '轻快', '音效3', '音效4', '音效5', '音效6'], 2)),
        f('倒车提示音效设置', true, false, mk6('倒车音', 0)),
        f('防撞提示音效设置', true, false, mk6('防撞音', 0)),
        f('锁车提示音量', true, false),
        f('开锁提示音量', true, false),
        f('上锁音量', true, true),
        f('解锁音量', true, true),
        f('寻车音量', true, true),
        f('转向灯音量', true, true),
        f('刹车提示音量', true, false),
        f('倒车提示音量', true, false),
        f('防盗提示音量', true, false),
        f('来电提醒音量', true, false),
        f('低电量提示音量', true, false),
        f('按键音量', true, false),
        f('模式切换音量', true, false),
        f('操作警告音量', true, false)
      ]
    },
    {
      id: 'tune',
      name: '驾驶调校',
      features: [
        f('电压设置', true, false),
        f('电池容量设置', true, false),
        f('电流调节', true, false),
        f('机械钥匙快控车', true, false),
        f('机械钥匙控车常规版', true, false),
        f('机械钥匙控车增强版', true, false),
        f('侧撑感应', true, false),
        f('休眠模式', true, false),
        f('侧倾检测', true, false),
        f('电子刹车', true, false),
        f('能量回收', true, false),
        f('启动力度', true, false),
        f('定速巡航', true, false),
        f('边撑断电', true, false),
        f('电量长续航', true, false),
        f('智能补电', true, false)
      ]
    },
    {
      id: 'mode',
      name: '骑行模式',
      features: [
        f('骑行模式', true, true),
        f('倒车', true, false),
        f('推车', true, false),
        f('动力模式（全速）', true, false),
        f('运动模式（超速）', true, false),
        f('节能模式（限速）', true, false),
        f('开机默认档位', true, false),
        f('TCS 牵引控制', true, false),
        f('HDC 陡坡缓降装置', true, false),
        f('ARB 防翻滚设置', true, false),
        f('赛模式', true, false)
      ]
    },
    {
      id: 'hardware',
      name: '硬件管理',
      features: [
        f('把加热预约', true, false),
        f('坐加热预约', true, false),
        f('车主转让', true, false),
        f('更换激活仪表', true, false),
        f('更换激活中控', true, false),
        f('更换激活控制器', true, false),
        f('配 NFC 钥匙', true, false),
        f('主电池电量校准', true, false),
        f('低压电量提醒', true, false),
        f('锂电池', true, false),
        f('车辆封存充电模式（锂电）', true, false),
        f('电池保养指南', true, false),
        f('仪表固件升级', true, false),
        f('中控固件升级', true, false),
        f('控制器固件升级', true, false),
        f('BLE 固件升级', true, false),
        f('高频次语音设置', true, false),
        f('低频次语音设置', true, false),
        f('修复/误操作语音设置', true, false)
      ]
    }
  ]
}

export function countFeatures(categories: Category[]) {
  return categories.reduce((total, category) => total + category.features.length, 0)
}

export function featureKey(categoryId: string, index: number) {
  return `${categoryId}-${index}`
}
