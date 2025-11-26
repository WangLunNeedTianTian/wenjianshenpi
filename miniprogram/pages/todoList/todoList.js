// pages/todoList/todoList.js
const app = getApp();

Page({
  data: {
    todoList: [],
    page: 0,
    pageSize: 10,
    hasMore: true,
    loading: false
  },

  onLoad() {
    this.resetAndLoad();
  },

  // 下拉刷新（可选）
  onPullDownRefresh() {
    this.resetAndLoad(true);
  },

  resetAndLoad(stopPullDown = false) {
    this.setData({ todoList: [], page: 0, hasMore: true }, () => {
      this.loadTodoList().finally(() => {
        if (stopPullDown) wx.stopPullDownRefresh();
      });
    });
  },

  async loadTodoList() {
    if (this.data.loading || !this.data.hasMore) return;

    const db = wx.cloud.database();
    const userInfo = app.globalData.userInfo || {};
    const userName = userInfo.name;
    const userLevel = userInfo.level;

    if (!userName || userLevel === 'L0') {
      // 无权限或无用户信息
      this.setData({ hasMore: false });
      return;
    }

    // 组装条件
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
        this.setData({ hasMore: false });
        return;
    }

    const { page, pageSize } = this.data;

    this.setData({ loading: true });
    try {
      const res = await db.collection('shenpilist')
        .where(condition)
        .orderBy('submitTime', 'desc')
        .skip(page * pageSize)
        .limit(pageSize)
        .get();

      const newList = res.data || [];
      this.setData({
        todoList: [...this.data.todoList, ...newList],
        hasMore: newList.length === pageSize,
        page: newList.length === pageSize ? page + 1 : page
      });
    } catch (e) {
      console.error("加载待办失败：", e);
    } finally {
      this.setData({ loading: false });
    }
  },

  // 上拉触底加载更多
  onReachBottom() {
    this.loadTodoList();
  },

  // 跳转到待审详情
  goPending(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    wx.navigateTo({ url: '/pages/pending/pending?id=' + id });
  }
});
