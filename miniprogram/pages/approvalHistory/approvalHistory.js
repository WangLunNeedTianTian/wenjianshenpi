const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    list: []
  },

  onLoad() {
    this.getHistoryList();
  },

  getHistoryList() {
    const userInfo = app.globalData.userInfo || {};
    const userName = userInfo.name;

    if (!userName) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      return;
    }

    db.collection('shenpilist')
      .where({
        submitterName: userName,
        approvalStatus: db.command.or(["审批通过", "审批不通过"])
      })
      .orderBy('submitTime', 'desc')
      .get()
      .then(res => {
        this.setData({ list: res.data });
      })
      .catch(err => {
        console.error("获取审批记录失败", err);
      });
  },

  goDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({
      url: `/pages/submittedDetail/submittedDetail?id=${id}`
    });
  }
});
