<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { formatShortTime, Message, parseTime } from '@/message/mock'
import {
  blockUser, canRecall, canSend, currentUser, getConversation, getMessage, getMessages, getPeer, isFollowing,
  messageState, recallMessage, retryMessage, SendCheck, sendMessage, simulatePeerReply, toggleFollow, unblockUser
} from '@/message/store'

const conversationId = ref('')
const draft = ref('')
const scrollTarget = ref('')
const me = computed(() => currentUser())
const conversation = computed(() => getConversation(conversationId.value))
const peer = computed(() => conversation.value ? getPeer(conversation.value, me.value.id) : undefined)
const messages = computed(() => conversationId.value ? getMessages(conversationId.value) : [])
const check = computed<SendCheck>(() => conversation.value
  ? canSend(conversation.value, me.value.id)
  : { ok: false, reason: '会话不存在或已删除', remaining: 0, mutual: false, stranger: true })
const following = computed(() => !!peer.value && isFollowing(me.value.id, peer.value.id))
const exhausted = computed(() => check.value.reason === '消息次数已用完，互关后可以继续聊天')
const showStrangerQuota = computed(() => !!peer.value && !check.value.mutual
  && peer.value.allowStranger && !check.value.reason.includes('拉黑'))
const strangerNotice = computed(() => {
  if (!conversation.value || !showStrangerQuota.value) return ''
  if (exhausted.value) return '消息次数已用完，互关后可以继续聊天'
  if (!conversation.value.peerReplied) return `对方还不是你的好友，仅可发起${check.value.remaining}条消息`
  return `对方已回复，你还可以发送${check.value.remaining}条消息，互关后可自由聊天`
})
const inputPlaceholder = computed(() => {
  if (exhausted.value) return '消息次数已用完，互关后可以继续聊天'
  if (!check.value.ok) return check.value.reason
  return '说点什么…'
})
const followText = computed(() => check.value.mutual ? '已互关' : following.value ? '已关注' : '关注')
const blockedByMe = computed(() => !!peer.value && messageState.blocks.some((item) =>
  item.ownerId === me.value.id && item.targetId === peer.value!.id
))

onLoad((options) => {
  conversationId.value = options?.id || getConversation('c-2')?.id || ''
  if (conversation.value) conversation.value.unread = 0
  scrollToBottom()
})
watch(() => messages.value.length, scrollToBottom)

function scrollToBottom() {
  nextTick(() => {
    setTimeout(() => {
      const last = messages.value[messages.value.length - 1]
      if (last) scrollTarget.value = `message-${last.id}`
    }, 30)
  })
}
function shouldShowTime(message: Message, index: number) {
  if (index === 0) return true
  return parseTime(message.sentAt) - parseTime(messages.value[index - 1].sentAt) >= 5 * 60 * 1000
}
function senderOf(message: Message) {
  return message.senderId === me.value.id ? me.value : peer.value
}
function submitMessage() {
  const content = draft.value.trim()
  if (!content || !conversation.value) return
  if (!check.value.ok) {
    uni.showToast({ title: check.value.reason, icon: 'none' })
    return
  }
  const message = sendMessage(conversation.value.id, content)
  if (message) {
    draft.value = ''
    scrollToBottom()
  }
}
function retry(message: Message) {
  if (message.status === 'failed') retryMessage(message.id)
}
function openMessageActions(message: Message) {
  if (message.recalledAt || !peer.value || !conversation.value) return
  const actions: Array<{ label: string; run: () => void }> = []
  if (canRecall(message)) {
    actions.push({
      label: '撤回消息',
      run: () => {
        if (recallMessage(message.id)) uni.showToast({ title: '消息已撤回', icon: 'none' })
        else uni.showToast({ title: '已超过可撤回时间', icon: 'none' })
      }
    })
  }
  actions.push({ label: '举报', run: () => reportMessage(message) })
  uni.showActionSheet({
    itemList: actions.map((item) => item.label),
    success: (result) => actions[result.tapIndex]?.run()
  })
}
function reportMessage(message: Message) {
  if (!peer.value || !conversation.value) return
  const query = `targetId=${encodeURIComponent(peer.value.id)}&messageId=${encodeURIComponent(message.id)}&conversationId=${encodeURIComponent(conversation.value.id)}`
  uni.navigateTo({ url: `/pages/message/app/report?${query}` })
}
function changeFollow() {
  if (!peer.value) return
  toggleFollow(peer.value.id)
  uni.showToast({ title: check.value.mutual ? '已互关，可自由聊天' : '关注状态已更新', icon: 'none' })
}
function toggleBlock() {
  const target = peer.value
  if (!target) return
  const removing = blockedByMe.value
  uni.showModal({
    title: removing ? '移出黑名单' : '拉黑用户',
    content: removing ? `确定将「${target.nickname}」移出黑名单吗？` : `拉黑「${target.nickname}」后，双向都无法发送私信。`,
    confirmText: removing ? '移出' : '拉黑',
    confirmColor: removing ? '#1677FF' : '#FF4D4F',
    success: (result) => {
      if (!result.confirm) return
      if (removing) unblockUser(me.value.id, target.id)
      else blockUser(me.value.id, target.id)
      uni.showToast({ title: removing ? '已移出黑名单' : '已拉黑，可在黑名单中移出', icon: 'none' })
    }
  })
}
function replyDemo() {
  if (!conversation.value) return
  const replied = simulatePeerReply(conversation.value.id)
  if (!replied) {
    uni.showToast({ title: '对方已被限制或封禁，无法回复', icon: 'none' })
    return
  }
  scrollToBottom()
}
function goProfile() {
  if (!peer.value) return
  uni.navigateTo({ url: `/pages/message/app/profile?userId=${encodeURIComponent(peer.value.id)}` })
}
function goBack() {
  uni.navigateBack({
    fail: () => uni.reLaunch({ url: '/pages/message/app/conversations' })
  })
}
</script>

<template>
  <view class="shell">
    <app-sidebar active="msg-app-chat" />
    <view class="page">
      <view class="breadcrumb">
        <text>私信管理</text><text class="sep">/</text><text>APP 演示</text><text class="sep">/</text><text class="cur">聊天详情</text>
      </view>
      <view class="page-head">
        <view>
          <text class="page-title">私信聊天</text>
          <text class="page-sub">消息状态、陌生人额度与拉黑规则实时演示</text>
        </view>
        <view class="head-btns">
          <wd-button plain type="primary" size="small" @click="replyDemo">模拟对方回复</wd-button>
        </view>
      </view>

      <view class="demo-stage">
        <phone-demo>
          <view v-if="conversation && peer" class="app-screen">
            <view class="chat-nav">
              <text class="back" @click="goBack">返回</text>
              <view class="peer-summary" @click="goProfile">
                <view class="mini-avatar" :style="{ backgroundColor: peer.avatarColor }">{{ peer.nickname.charAt(0) }}</view>
                <view class="peer-text">
                  <text class="peer-name">{{ peer.nickname }}</text>
                  <text class="peer-relation">{{ check.mutual ? '互关好友' : '陌生人' }}</text>
                </view>
              </view>
              <view class="nav-actions">
                <view class="follow-button" :class="{ active: following }" @click="changeFollow">{{ followText }}</view>
                <view class="block-button" :class="{ blocked: blockedByMe }" @click="toggleBlock">{{ blockedByMe ? '已拉黑' : '拉黑' }}</view>
              </view>
            </view>

            <scroll-view scroll-y class="message-scroll" :scroll-into-view="scrollTarget">
              <view class="message-list">
                <view v-if="!messages.length" class="message-empty">暂无消息，发起第一句私信吧</view>
                <block v-for="(message, index) in messages" :key="message.id">
                  <view v-if="shouldShowTime(message, index)" class="time-divider">{{ formatShortTime(message.sentAt) }}</view>
                  <view v-if="message.recalledAt" :id="`message-${message.id}`" class="recalled">
                    {{ message.senderId === me.id ? '你撤回了一条消息' : '对方撤回了一条消息' }}
                  </view>
                  <view
                    v-else
                    :id="`message-${message.id}`"
                    class="message-row"
                    :class="{ own: message.senderId === me.id }"
                  >
                    <view class="message-avatar" :style="{ backgroundColor: senderOf(message)?.avatarColor }">
                      {{ senderOf(message)?.nickname.charAt(0) }}
                    </view>
                    <view class="message-content">
                      <view class="bubble" @longpress="openMessageActions(message)">{{ message.text }}</view>
                      <text
                        v-if="message.senderId === me.id"
                        class="message-status"
                        :class="message.status"
                        @click="retry(message)"
                      >
                        {{ message.status === 'sending' ? '发送中' : message.status === 'failed' ? '发送失败，点击重试' : '已送达' }}
                      </text>
                    </view>
                  </view>
                </block>
              </view>
            </scroll-view>

            <view v-if="strangerNotice" class="stranger-notice" :class="{ exhausted }">{{ strangerNotice }}</view>
            <view v-else-if="!check.ok" class="restriction-notice">{{ check.reason }}</view>
            <view class="composer" :class="{ disabled: !check.ok }">
              <input
                v-model="draft"
                class="message-input"
                :disabled="!check.ok"
                :placeholder="inputPlaceholder"
                placeholder-style="color:rgba(0,0,0,.45)"
                confirm-type="send"
                @confirm="submitMessage"
              />
              <view class="send-button" :class="{ disabled: !check.ok || !draft.trim() }" @click="submitMessage">发送</view>
            </view>
          </view>
          <view v-else class="missing-state">
            <text>会话不存在或已删除</text>
            <text class="missing-back" @click="goBack">返回会话列表</text>
          </view>
        </phone-demo>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.page { min-height: 100vh; box-sizing: border-box; background: #f5f5f5; }
.breadcrumb { display: flex; gap: 6rpx; color: rgba(0, 0, 0, 0.45); font-size: 24rpx; .sep { color: rgba(0, 0, 0, 0.45); } .cur { color: rgba(0, 0, 0, 0.88); } }
.page-head { display: flex; justify-content: space-between; align-items: flex-start; margin: 24rpx 0 20rpx; }
.head-btns { display: flex; gap: 16rpx; }
.demo-stage { display: flex; justify-content: center; padding: 12rpx 0 32rpx; }

.app-screen { height: 100%; display: flex; flex-direction: column; background: #f5f5f5; color: rgba(0, 0, 0, 0.88); }
.chat-nav { height: 64px; flex-shrink: 0; padding: 0 14px; box-sizing: border-box; display: flex; align-items: center; background: #fff; border-bottom: 1px solid #f0f0f0; }
.back { width: 44px; flex-shrink: 0; color: rgba(0, 0, 0, 0.65); font-size: 12px; }
.peer-summary { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; }
.mini-avatar { width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 14px; font-weight: 600; }
.peer-text { min-width: 0; margin-left: 8px; }
.peer-name { display: block; max-width: 100px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; font-weight: 600; }
.peer-relation { display: block; margin-top: 2px; color: rgba(0, 0, 0, 0.45); font-size: 9px; }
.nav-actions { flex-shrink: 0; display: flex; align-items: center; gap: 6px; }
.follow-button { min-width: 48px; height: 26px; box-sizing: border-box; padding: 0 9px; border: 1px solid #1677ff; border-radius: 14px; color: #1677ff; font-size: 11px; line-height: 24px; text-align: center; }
.follow-button.active { color: rgba(0, 0, 0, 0.65); border-color: #d9d9d9; background: #fafafa; }
.block-button { min-width: 42px; height: 26px; box-sizing: border-box; padding: 0 8px; border: 1px solid #ff4d4f; border-radius: 14px; color: #ff4d4f; font-size: 10px; line-height: 24px; text-align: center; }
.block-button.blocked { color: #fff; background: #ff4d4f; }
.message-scroll { flex: 1; min-height: 0; }
.message-list { padding: 14px 14px 20px; box-sizing: border-box; }
.message-empty { padding: 80px 0; color: rgba(0, 0, 0, 0.45); font-size: 12px; text-align: center; }
.time-divider { margin: 8px 0 16px; color: rgba(0, 0, 0, 0.45); font-size: 10px; text-align: center; }
.message-row { margin-bottom: 16px; display: flex; align-items: flex-start; }
.message-row.own { flex-direction: row-reverse; }
.message-avatar { width: 34px; height: 34px; flex-shrink: 0; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 13px; }
.message-content { max-width: 72%; margin: 0 9px; display: flex; flex-direction: column; align-items: flex-start; }
.own .message-content { align-items: flex-end; }
.bubble { padding: 10px 12px; border: 1px solid #f0f0f0; border-radius: 4px 14px 14px 14px; color: rgba(0, 0, 0, 0.88); background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04); font-size: 13px; line-height: 20px; word-break: break-all; }
.own .bubble { border-radius: 14px 4px 14px 14px; color: #fff; background: #1677ff; border-color: #1677ff; }
.message-status { margin-top: 5px; color: rgba(0, 0, 0, 0.45); font-size: 9px; }
.message-status.failed { color: #ff4d4f; }
.recalled { margin: 10px 0 16px; color: rgba(0, 0, 0, 0.45); font-size: 10px; text-align: center; }
.stranger-notice, .restriction-notice { flex-shrink: 0; padding: 8px 14px; box-sizing: border-box; color: #faad14; background: #fffbe6; border-top: 1px solid #ffe58f; font-size: 11px; line-height: 17px; text-align: center; }
.stranger-notice.exhausted { color: #ff4d4f; background: #fff2f0; border-color: #ffccc7; }
.restriction-notice { color: rgba(0, 0, 0, 0.45); background: #fafafa; border-color: #f0f0f0; }
.composer { flex-shrink: 0; padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); box-sizing: border-box; display: flex; align-items: center; gap: 9px; background: #fff; border-top: 1px solid #f0f0f0; }
.composer.disabled { background: #fafafa; }
.message-input { flex: 1; min-width: 0; height: 38px; padding: 0 12px; box-sizing: border-box; border-radius: 19px; color: rgba(0, 0, 0, 0.88); background: #f5f5f5; font-size: 12px; }
.composer.disabled .message-input { color: rgba(0, 0, 0, 0.45); background: #f0f0f0; }
.send-button { width: 54px; height: 34px; flex-shrink: 0; border-radius: 17px; color: #fff; background: #1677ff; font-size: 12px; line-height: 34px; text-align: center; }
.send-button:not(.disabled):active { background: #0958d9; }
.send-button.disabled { color: rgba(0, 0, 0, 0.45); background: #f0f0f0; }
.missing-state { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 20px; color: rgba(0, 0, 0, 0.45); font-size: 14px; }
.missing-back { color: #1677ff; font-size: 12px; }
</style>
