<script setup lang="ts">
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { currentAdmin, login } from '@/system/auth'
import { getFirstAccessiblePath } from '@/system/navigation'
import { hasPermission } from '@/system/auth'

const form = reactive({ username: 'admin', password: 'admin123' })
const error = ref('')
const loading = ref(false)
const redirect = ref('')
const demoAccounts = [
  { username: 'admin', password: 'admin123', name: '超级管理员', scope: '全部功能' },
  { username: 'ops', password: 'ops123', name: '运营人员', scope: '主题、弹窗、私信' },
  { username: 'control', password: 'control123', name: 'App 控制', scope: 'App 与仪表配置' },
  { username: 'viewer', password: 'viewer123', name: '只读访客', scope: '仅查看业务页面' }
]

onLoad((query) => {
  redirect.value = typeof query?.redirect === 'string' ? decodeURIComponent(query.redirect) : ''
})

function fillAccount(account: typeof demoAccounts[number]) {
  form.username = account.username
  form.password = account.password
  error.value = ''
}

function submit() {
  error.value = ''
  if (!form.username.trim() || !form.password) {
    error.value = '请输入账号和密码'
    return
  }
  loading.value = true
  const result = login(form.username, form.password)
  loading.value = false
  if (!result.ok) {
    error.value = result.message
    return
  }
  const fallback = getFirstAccessiblePath('admin', hasPermission) || getFirstAccessiblePath('app', hasPermission)
  uni.reLaunch({ url: redirect.value || fallback })
  uni.showToast({ title: `欢迎，${currentAdmin.value?.name || ''}`, icon: 'none' })
}
</script>

<template>
  <view class="login-page">
    <view class="login-decoration decoration-one" />
    <view class="login-decoration decoration-two" />
    <view class="login-layout">
      <view class="login-intro">
        <view class="brand-mark">驹</view>
        <text class="brand-name">小驹 GO 管理后台</text>
        <text class="intro-title">一个入口，连接运营与 App 体验</text>
        <text class="intro-desc">统一管理主题、消息弹窗、私信与 App 控制，按角色分配页面和关键操作权限。</text>
        <view class="intro-points">
          <text>双端信息架构</text><text>动态字典维护</text><text>角色权限控制</text>
        </view>
      </view>
      <view class="login-card">
        <view class="card-head">
          <text class="login-title">管理员登录</text>
          <text class="login-subtitle">使用演示账号体验不同角色权限</text>
        </view>
        <view class="field">
          <text class="field-label">账号</text>
          <input v-model="form.username" class="field-input" placeholder="请输入管理员账号" @confirm="submit" />
        </view>
        <view class="field">
          <text class="field-label">密码</text>
          <input v-model="form.password" class="field-input" password placeholder="请输入密码" @confirm="submit" />
        </view>
        <view v-if="error" class="error-message">{{ error }}</view>
        <wd-button block type="primary" :loading="loading" @click="submit">登录</wd-button>
        <view class="demo-head"><text>快捷填充演示账号</text><text class="demo-line" /></view>
        <view class="demo-list">
          <view v-for="account in demoAccounts" :key="account.username" class="demo-account" @click="fillAccount(account)">
            <view class="demo-main"><text class="demo-name">{{ account.name }}</text><text class="demo-user">{{ account.username }}</text></view>
            <text class="demo-scope">{{ account.scope }}</text>
          </view>
        </view>
        <text class="local-notice">仅用于本地功能演示，数据保存在浏览器，不作为生产环境认证方案。</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.login-page { min-height: 100vh; overflow: hidden; padding: 32px; background: #f5f5f5; }
.login-decoration { display: none; }
.login-layout { max-width: 960px; min-height: calc(100vh - 64px); margin: 0 auto; display: flex; align-items: center; justify-content: center; gap: 72px; }
.login-intro { width: 400px; display: flex; flex-direction: column; align-items: flex-start; }
.brand-mark { width: 48px; height: 48px; display: flex; align-items: center; justify-content: center; color: #fff; background: #1677ff; border-radius: 8px; font-size: 26px; font-weight: 600; }
.brand-name { margin-top: 20px; color: #1677ff; font-size: 18px; font-weight: 600; }
.intro-title { margin-top: 14px; color: rgba(0,0,0,.88); font-size: 30px; line-height: 1.4; font-weight: 600; }
.intro-desc { margin-top: 16px; color: rgba(0,0,0,.65); font-size: 14px; line-height: 1.8; }
.intro-points { margin-top: 24px; display: flex; flex-wrap: wrap; gap: 8px; }
.intro-points text { padding: 5px 10px; color: rgba(0,0,0,.65); background: #fff; border: 1px solid #d9d9d9; border-radius: 6px; font-size: 12px; }
.login-card { width: 400px; flex-shrink: 0; padding: 32px; background: #fff; border: 1px solid #f0f0f0; border-radius: 8px; box-shadow: 0 6px 16px rgba(0,0,0,.08); box-sizing: border-box; }
.card-head { margin-bottom: 24px; }
.login-title { display: block; color: rgba(0,0,0,.88); font-size: 24px; line-height: 32px; font-weight: 600; }
.login-subtitle { display: block; margin-top: 6px; color: rgba(0,0,0,.45); font-size: 14px; }
.field { margin-bottom: 16px; }
.field-label { display: block; margin-bottom: 8px; color: rgba(0,0,0,.88); font-size: 14px; font-weight: 500; }
.field-input { width: 100%; height: 32px; padding: 0 11px; color: rgba(0,0,0,.88); background: #fff; border: 1px solid #d9d9d9; border-radius: 6px; box-sizing: border-box; font-size: 14px; transition: border-color .2s, box-shadow .2s; }
.field-input:focus { border-color: #1677ff; box-shadow: 0 0 0 2px rgba(22,119,255,.1); outline: none; }
.error-message { margin: -4px 0 14px; color: #ff4d4f; font-size: 13px; }
.demo-head { margin: 24px 0 12px; display: flex; align-items: center; gap: 12px; color: rgba(0,0,0,.45); font-size: 12px; white-space: nowrap; }
.demo-line { height: 1px; flex: 1; background: #f0f0f0; }
.demo-list { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.demo-account { padding: 10px; border: 1px solid #f0f0f0; border-radius: 6px; cursor: pointer; transition: border-color .2s, background .2s; }
.demo-account:hover { border-color: #4096ff; background: #fafafa; }
.demo-account:active { border-color: #1677ff; background: #e6f4ff; }
.demo-main { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.demo-name { color: rgba(0,0,0,.88); font-size: 13px; font-weight: 500; }
.demo-user { color: #1677ff; font-size: 11px; }
.demo-scope { display: block; margin-top: 5px; color: rgba(0,0,0,.45); font-size: 11px; }
.local-notice { display: block; margin-top: 18px; color: rgba(0,0,0,.45); font-size: 11px; line-height: 1.6; text-align: center; }
@media (max-width: 900px) {
  .login-page { padding: 28px 20px; }
  .login-layout { min-height: auto; flex-direction: column; gap: 28px; }
  .login-intro { width: 100%; max-width: 400px; }
  .intro-title { font-size: 26px; }
  .intro-desc { font-size: 14px; }
  .login-card { width: 100%; max-width: 400px; padding: 24px; }
}
</style>
