// pages/pending/pending.js
const db = wx.cloud.database()
const app = getApp()

Page({
  data: {
    item: null,
    loading: true,
    approvalComment: '',
    acting: false,
    canReview: false   // 是否显示底部审批区
  },

  onLoad(options) {
    const id = options.id
    if (!id) return
    this.itemId = id
    this.fetchDetail()
  },

  async fetchDetail() {
    this.setData({ loading: true })
    try {
      const res = await db.collection('shenpilist').doc(this.itemId).get()
      const item = res.data

      // 判断当前用户是否具备审批权限（对应级别且状态为待审核）
      const { name: userName, level: userLevel } = app.globalData.userInfo || {}
      let canReview = false
      if (userName && userLevel && userLevel !== 'L0' && item) {
        const map = {
          L1: { nameKey: 'firstReviewerName',  statusKey: 'firstReviewStatus'  },
          L2: { nameKey: 'secondReviewerName', statusKey: 'secondReviewStatus' },
          L3: { nameKey: 'thirdReviewerName',  statusKey: 'thirdReviewStatus'  },
          L4: { nameKey: 'fourthReviewerName', statusKey: 'fourthReviewStatus' },
          L5: { nameKey: 'fifthReviewerName',  statusKey: 'fifthReviewStatus'  }
        }
        const conf = map[userLevel]
        if (conf) {
          const isMine = item[conf.nameKey] === userName
          const isPending = (item[conf.statusKey] || '待审核') === '待审核'
          canReview = isMine && isPending
        }
      }

      this.setData({ item, canReview })
    } catch (err) {
      console.error("获取详情失败", err)
      wx.showToast({ title: '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  // 点击文件名称或框，预览文件
  previewFile(e) {
    const fileID = e.currentTarget.dataset.fileid
    const name = e.currentTarget.dataset.name
    const ext = (name || '').split('.').pop().toLowerCase()

    if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
      wx.previewImage({
        urls: (this.data.item.uploadedFiles || []).map(f => f.fileID),
        current: fileID
      })
    } else {
      wx.cloud.downloadFile({
        fileID,
        success: res => {
          wx.openDocument({
            filePath: res.tempFilePath,
            showMenu: true
          })
        },
        fail: () => {
          wx.showToast({ title: '文件打开失败', icon: 'none' })
        }
      })
    }
  },

  onCommentInput(e) {
    this.setData({ approvalComment: e.detail.value })
  },

  // 审批通过
  onApprove() {
    if (!this.data.approvalComment.trim()) {
      wx.showToast({ title: '请先填写审批意见', icon: 'none' });
      return;
    }
    this.updateReview(true);
  },

  // 审批不通过（带二次确认）
  onReject() {
    if (!this.data.approvalComment.trim()) {
      wx.showToast({ title: '请先填写审批意见', icon: 'none' });
      return;
    }
    wx.showModal({
      title: '确认驳回',
      content: '确定要将该审批标记为“审批不通过”吗？',
      confirmText: '确定',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          this.updateReview(false);
        }
      }
    });
  },

  // 统一处理通过/不通过
  async updateReview(isPass) {
    if (!this.data.item || this.data.acting) return

    const { name: userName, level: userLevel } = app.globalData.userInfo || {}
    if (!userLevel || userLevel === 'L0') {
      wx.showToast({ title: '无审批权限', icon: 'none' })
      return
    }

    const item = this.data.item

    // level 映射
    const levelNum = parseInt(userLevel.slice(1), 10) // 1..5
    const map = {
      1: { opinionKey: 'firstOpinion',  statusKey: 'firstReviewStatus',  nameKey: 'firstReviewerName',  timeKey: 'firstReviewTime'  },
      2: { opinionKey: 'secondOpinion', statusKey: 'secondReviewStatus', nameKey: 'secondReviewerName', timeKey: 'secondReviewTime' },
      3: { opinionKey: 'thirdOpinion',  statusKey: 'thirdReviewStatus',  nameKey: 'thirdReviewerName',  timeKey: 'thirdReviewTime'  },
      4: { opinionKey: 'fourthOpinion', statusKey: 'fourthReviewStatus', nameKey: 'fourthReviewerName', timeKey: 'fourthReviewTime' },
      5: { opinionKey: 'fifthOpinion',  statusKey: 'fifthReviewStatus',  nameKey: 'fifthReviewerName',  timeKey: 'fifthReviewTime'  }
    }
    const conf = map[levelNum]
    if (!conf) {
      wx.showToast({ title: '非法级别', icon: 'none' })
      return
    }

    // 双重校验：必须轮到自己且是待审核
    const isMine = item[conf.nameKey] === userName
    const isPending = (item[conf.statusKey] || '待审核') === '待审核'
    if (!isMine || !isPending) {
      wx.showToast({ title: '当前不可审批', icon: 'none' })
      return
    }

    const payload = {}
    // 记录审核时间
    payload[conf.timeKey] = db.serverDate()

    if (!isPass) {
      // ✅ 驳回：保存本级意见 + 标记本级为“审核不通过” + 总状态“审批不通过”
      payload[conf.opinionKey] = this.data.approvalComment.trim()
      payload[conf.statusKey]  = '审核不通过'
      payload['approvalStatus'] = '审批不通过'
    } else {
      // 通过：保存本级意见 + 标记本级为“审核通过”
      payload[conf.opinionKey] = this.data.approvalComment.trim()
      payload[conf.statusKey]  = '审核通过'

      // 终态判断：L3 && reviewerLevelCount=3；L4 && reviewerLevelCount=4；L5 恒终态
      const totalLevels = item.reviewerLevelCount || 3
      if (
        (levelNum === 3 && totalLevels === 3) ||
        (levelNum === 4 && totalLevels === 4) ||
        (levelNum === 5)
      ) {
        payload['approvalStatus'] = '审批通过'
      }
    }

    this.setData({ acting: true })
    try {
      await db.collection('shenpilist').doc(this.itemId).update({ data: payload })
      wx.showToast({ title: isPass ? '已通过' : '已驳回', icon: 'success' })

      // 刷新当前详情，以便 canReview/状态及时更新
      await this.fetchDetail()

      // 返回上一页并刷新列表
      this.refreshPrevAndBack()
    } catch (e) {
      console.error('更新审批失败', e)
      wx.showToast({ title: '操作失败，请重试', icon: 'none' })
    } finally {
      this.setData({ acting: false })
    }
  },

  // 返回上一页并触发刷新（调用列表页 resetAndLoad）
  refreshPrevAndBack() {
    const pages = getCurrentPages();
    const prevPage = pages[pages.length - 2];
    if (prevPage && typeof prevPage.resetAndLoad === 'function') {
      try {
        prevPage.resetAndLoad();
      } catch (e) {
        wx.startPullDownRefresh?.();
      }
    }
    wx.navigateBack({ delta: 1 });
  }
})
