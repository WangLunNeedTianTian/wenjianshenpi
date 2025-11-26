const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    list: []
  },

  onLoad() {
    this.getSubmittedList();
  },

  getSubmittedList() {
    const userInfo = app.globalData.userInfo || {};
    const userName = userInfo.name;

    if (!userName) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    db.collection('shenpilist')
      .where({
        approvalStatus: "提交待审批",
        submitterName: userName
      })
      .orderBy('submitTime', 'desc')
      .get()
      .then(res => {
        this.setData({ list: res.data });
      })
      .catch(err => {
        console.error("获取提交审批列表失败", err);
      });
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/submittedDetail/submittedDetail?id=${id}`
    });
  }
});
