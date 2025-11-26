// pages/home/home.js
const app = getApp();

Page({
  data: {
    submittedCount: 0,
    draftCount: 0,
    historyCount: 0,
    showTodo: false,
    todoList: []
  },

  onShow() {
    this.loadCounts();
    this.loadTodo();
  },

  // 加载流程数量
  async loadCounts() {
    const db = wx.cloud.database();
    const userInfo = app.globalData.userInfo || {};
    const userName = userInfo.name;

    if (!userName) {
      console.warn("未获取到用户信息");
      return;
    }

    db.collection('shenpilist')
      .where({ approvalStatus: "提交待审批", submitterName: userName })
      .count()
      .then(res => this.setData({ submittedCount: res.total }));

    db.collection('shenpilist')
      .where({ approvalStatus: "草稿", submitterName: userName })
      .count()
      .then(res => this.setData({ draftCount: res.total }));

    db.collection('shenpilist')
      .where(
        db.command.and([
          { submitterName: userName },
          db.command.or([
            { approvalStatus: "审批通过" },
            { approvalStatus: "审批不通过" }
          ])
        ])
      )
      .count()
      .then(res => this.setData({ historyCount: res.total }));
  },

  // 加载我的待办（仅显示3条）
  async loadTodo() {
    const db = wx.cloud.database();
    const userInfo = app.globalData.userInfo || {};
    const userLevel = userInfo.level;
    const userName = userInfo.name;

    if (!userName) {
      this.setData({ showTodo: false, todoList: [] });
      return;
    }

    if (userLevel === "L0") {
      this.setData({ showTodo: false, todoList: [] });
      return;
    }

    let condition = {};
    switch (userLevel) {
      case "L1":
        condition = { 
          firstReviewerName: userName, 
          firstReviewStatus: "待审核",
          approvalStatus:"提交待审批"
        };
        break;
      case "L2":
        condition = {
          secondReviewerName: userName,
          firstReviewStatus: "审核通过",
          secondReviewStatus: "待审核",
          approvalStatus:"提交待审批"
        };
        break;
      case "L3":
        condition = {
          thirdReviewerName: userName,
          firstReviewStatus: "审核通过",
          secondReviewStatus: "审核通过",
          thirdReviewStatus: "待审核",
          approvalStatus:"提交待审批"
        };
        break;
      case "L4":
        condition = {
          reviewerLevelCount: db.command.in([4, 5]),
          fourthReviewerName: userName,
          firstReviewStatus: "审核通过",
          secondReviewStatus: "审核通过",
          thirdReviewStatus: "审核通过",
          fourthReviewStatus: "待审核",
          approvalStatus:"提交待审批"
        };
        break;
      case "L5":
        condition = {
          reviewerLevelCount: 5,
          fifthReviewerName: userName,
          firstReviewStatus: "审核通过",
          secondReviewStatus: "审核通过",
          thirdReviewStatus: "审核通过",
          fourthReviewStatus: "审核通过",
          fifthReviewStatus: "待审核",
          approvalStatus:"提交待审批"
        };
        break;
      default:
        this.setData({ showTodo: false, todoList: [] });
        return;
    }

    try {
      const res = await db.collection('shenpilist')
        .where(condition)
        .orderBy('submitTime', 'desc')
        .limit(3)
        .get();

      this.setData({
        showTodo: true,
        todoList: res.data
      });
    } catch (err) {
      console.error("加载待办失败：", err);
      this.setData({ showTodo: false, todoList: [] });
    }
  },

  // 页面跳转
  goNewApproval() {
    wx.navigateTo({ url: '/pages/newApproval/newApproval' });
  },
  goSubmitted() {
    wx.navigateTo({ url: '/pages/submitted/submitted' });
  },
  goDraftBox() {
    wx.navigateTo({ url: '/pages/draftBox/draftBox' });
  },
  goApprovalHistory() {
    wx.navigateTo({ url: '/pages/approvalHistory/approvalHistory' });
  },
  goPending(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: '/pages/pending/pending?id=' + id });
  },
  goMoreTodo() {
    wx.navigateTo({ url: '/pages/todoList/todoList' });
  }
});
