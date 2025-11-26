App({
  onLaunch() {
    wx.cloud.init({
      env: 'cloud1-9gsjzam218f6d975', // 替换成你的云开发环境ID
      traceUser: true
    });
  },
  globalData: {
    userInfo: null
  }
});