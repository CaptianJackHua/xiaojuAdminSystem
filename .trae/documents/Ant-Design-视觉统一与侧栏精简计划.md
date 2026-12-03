# Ant Design 视觉统一与侧栏精简计划

## Context

当前项目已具备管理端/前端 App 双端结构、登录、RBAC 和字典管理，但侧栏把编辑器、详情、预览、行为明细等下一层页面全部平铺，导航层级冗余；页面样式也混用深色侧栏、Arco 色值、绿色品牌变量及多套卡片/表单规则。此次改造目标是在不改变业务、路由权限和本地模拟数据的前提下，统一为 Ant Design 5 浅色风格，并让侧栏只呈现核心工作入口。

## 实施方案

### 1. 收敛导航，仅隐藏菜单、不删除页面

在 `src/system/navigation.ts` 的 `NavigationItem` 增加 `showInMenu?: boolean` 与 `parentKey?: string`，保留完整路由表供鉴权、标题和页面端识别使用。

- 管理端保留：主题库、发布中心、弹窗管理、私信会话查询、举报工单、私信配置、APP 功能配置、仪表功能配置、管理员管理、角色权限、字典管理。
- 管理端隐藏：皮肤编辑器、预览与真机归属“主题库”；弹窗配置、行为数据归属“弹窗管理”；后台消息查看归属“私信会话查询”。
- 前端 App 保留“私信会话、拉黑管理”；聊天详情、用户主页、举报提交作为会话的下一层页面。
- `getNavigationGroups` 和首个可访问路径只选择可见菜单；`getNavigationItem` 仍查询完整路由，避免削弱直接 URL 鉴权。
- `app-sidebar.vue` 仅渲染可见项，通过 `parentKey || key` 高亮父菜单，顶部继续显示当前真实页面名称。
- 保留现有列表编辑、预览、行为和消息详情入口；补充聊天页对方头像/昵称到用户主页的业务跳转，用户主页接收 `userId`，确保隐藏菜单后页面仍能自然到达。

### 2. 建立 Ant Design 5 视觉规范

以现有自动注入的 `src/uni.scss` 为 SCSS token 入口，并同步 `src/App.vue` 的全局 CSS 变量及 Wot UI 已暴露的主题变量，不引入 React、Ant Design Vue 或其他新组件库。

- 主色 `#1677ff`，hover `#4096ff`，active `#0958d9`，浅蓝选中底 `#e6f4ff`。
- 正文/次级/辅助文字使用 Ant Design 的 88%/65%/45% 黑色透明度；边框 `#d9d9d9`、分割线 `#f0f0f0`、布局背景 `#f5f5f5`、容器白色。
- 成功、警告、错误统一为 `#52c41a`、`#faad14`、`#ff4d4f`，保留各业务已有状态语义。
- 常规控件采用 32px 高度、6px 圆角；卡片/弹窗采用 6–8px 圆角、细分隔线和轻阴影，减少大面积浓色及夸张渐变。

### 3. 统一壳层和全局组件样式

重点修改 `src/components/app-sidebar/app-sidebar.vue`、`src/App.vue` 和共享手机外壳：

- 顶栏使用白色 Ant Header 风格，品牌区、双端切换、当前页面、账号和退出操作保持现有功能；侧栏改为白底深色文字，选中项使用浅蓝背景、蓝色文字和左侧指示条。
- 桌面壳层使用明确的 px 尺寸与紧凑间距（64px 顶栏、208px 侧栏、24px 内容区间距），同步调整全局 `.page` 偏移，避免 H5 下 rpx 随视口放大造成松散布局。
- 统一 Wot UI 主按钮、描边按钮、危险按钮、输入框、开关、分页/标签等状态；保留 easycom 和现有组件属性。
- 对通用页面标题、面包屑、卡片、筛选区、表格、空状态、弹窗标题栏和底部操作区建立一致规则；局部 scoped 样式中冲突的旧规则同步删除或改用 token，不依赖大量 `!important` 覆盖。

### 4. 分批迁移页面 scoped SCSS

按以下顺序处理现有页面，保留布局、业务列宽和交互逻辑：

1. 登录、系统管理、APP/仪表控制：收敛登录渐变和装饰，统一账号卡片、表格、角色权限块、字典双栏及弹窗。
2. 主题库、编辑器、预览、发布中心：统一筛选项、皮肤卡片、参数分组、版本表格、发布状态和操作按钮。
3. 弹窗列表、配置、行为数据：统一筛选项、表格、配置分组、按钮动作、预览操作和行为统计。
4. 私信后台与 App 演示：统一后台查询/举报/配置界面；App 页只调整演示容器和中性控件，保留手机尺寸、动态主题色、消息状态及业务交互。

### 5. 关键文件

- `src/system/navigation.ts`
- `src/components/app-sidebar/app-sidebar.vue`
- `src/App.vue`
- `src/uni.scss`
- `src/components/phone-demo/phone-demo.vue`
- `src/pages/auth/login.vue`
- `src/pages/system/*.vue`
- `src/pages/theme/*.vue`、`src/pages/popup/*.vue`、`src/pages/message/**/*.vue`
- `src/pages/index/index.vue`、`src/pages/wallpaper/index.vue`
- `src/pages/message/app/chat.vue`、`src/pages/message/app/profile.vue`

## 验证

1. 执行 `npx vue-tsc --noEmit` 和 `npm run build:h5`，修复全部编译与类型问题。
2. 浏览器检查管理端/App 顶栏切换、白色侧栏、父菜单高亮、表格横向滚动、表单弹窗及窄屏布局。
3. 从真实业务入口和直接 URL 分别访问全部隐藏页面，确认页面可到达、返回正常、标题正确、权限不绕过。
4. 使用 admin、ops、control、viewer 四账号核对菜单差异和只读操作，确认登录、退出及刷新会话不受影响。
5. 回归主题、弹窗、私信核心流程，确认 `xj-message-demo-v2`、`xj-popup-demo-v1` 及系统认证/字典数据不被清空或迁移。
6. 不提交 Git、不部署。
