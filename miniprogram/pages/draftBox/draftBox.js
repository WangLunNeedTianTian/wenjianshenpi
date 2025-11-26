const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    drafts: []
  },

  onLoad() {
    this.getDrafts();
  },

  onShow() {
    this.getDrafts();
  },

  getDrafts() {
    const userInfo = app.globalData.userInfo || {};
    const userName = userInfo.name;

    if (!userName) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    db.collection('shenpilist')
      .where({
        approvalStatus: "草稿",
        submitterName: userName
      })
      .orderBy('submitTime', 'desc')
      .get()
      .then(res => {
        this.setData({ drafts: res.data });
      })
      .catch(err => {
        console.error("获取草稿列表失败", err);
      });
  },

  goDraftDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/draftDetail/draftDetail?id=${id}`
    });
  },

  // 新增：删除草稿（更新为“已删除草稿”）
  deleteDraft(e) {
    const id = e.currentTarget.dataset.id;

    wx.showModal({
      title: '确认删除',
      content: '确认删除草稿？',
      success: (res) => {
        if (res.confirm) {
          db.collection('shenpilist')
            .doc(id)
            .update({
              data: {
                approvalStatus: '已删除草稿'
              }
            })
            .then(() => {
              wx.showToast({
                title: '删除成功',
                icon: 'success'
              });
              // 已不是“草稿”状态了，重新拉取列表
              this.getDrafts();
            })
            .catch(err => {
              console.error('删除草稿失败', err);
              wx.showToast({
                title: '删除失败',
                icon: 'none'
              });
            });
        }
      }
    });
  }
});
