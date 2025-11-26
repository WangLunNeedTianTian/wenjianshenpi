// pages/login/login.js
const app = getApp();

Page({
  data: {
    name: '',
    password: '',
    msg: ''
  },

  onNameInput(e) {
    this.setData({ name: e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ password: e.detail.value });
  },

  onLogin() {
    const db = wx.cloud.database();
    const { name, password } = this.data;

    if (!name || !password) {
      this.setData({ msg: '请输入姓名和密码' });
      return;
    }

    db.collection('userlist')
      .where({ name, password })
      .get()
      .then(res => {
        if (res.data.length > 0) {
          const userInfo = res.data[0];
          app.globalData.userInfo = {
            name: userInfo.name,
            phone: userInfo.phonenumber,
            department: userInfo.department,
            level: userInfo.level,   // ✅ 新增
            _id: userInfo._id
          };

          wx.showToast({ title: '登录成功', icon: 'success', duration: 1500 });
          setTimeout(() => {
            wx.redirectTo({ url: '/pages/home/home' });
          }, 200);
        } else {
          this.setData({ msg: '姓名或密码错误' });
        }
      })
      .catch(err => {
        console.error(err);
        this.setData({ msg: '登录失败，请稍后再试' });
      });
  }
});
