const db = wx.cloud.database()
Page({
  data: {
    item: null
  },
  onLoad(options) {
    const id = options.id
    db.collection('shenpilist').doc(id).get()
      .then(res => {
        this.setData({ item: res.data })
      })
      .catch(err => {
        console.error("获取详情失败", err)
      })
  },

  // 点击文件名称或框，预览文件
  previewFile(e) {
    const fileID = e.currentTarget.dataset.fileid
    const name = e.currentTarget.dataset.name
    const ext = name.split('.').pop().toLowerCase()

    if (['jpg', 'jpeg', 'png', 'gif'].includes(ext)) {
      // 图片预览
      wx.previewImage({
        urls: this.data.item.uploadedFiles.map(f => f.fileID),
        current: fileID
      })
    } else {
      // 文档下载并打开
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
  }
})
