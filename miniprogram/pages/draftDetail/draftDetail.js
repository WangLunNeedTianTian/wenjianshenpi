const app = getApp();
const db = wx.cloud.database();

Page({
  data: {
    draftId: "", 
    userInfo: {}, 
    files: [],   
    approvers: [null, null, null],
    userLevelList: [[], [], [], [], []],
    remark: "",
    approvalSubject: "",
    validationErrors: {},
    hasSubmitted: false
  },

  onLoad(options) {
    const id = options.id;
    this.setData({ draftId: id });

    // 获取用户信息
    if (app.globalData.userInfo) {
      this.setData({ userInfo: app.globalData.userInfo });
    }

    // 拉取用户列表（审批人）
    db.collection("userlist").get().then(res => {
      const data = res.data;
      let userLevelList = [[], [], [], [], []];
      data.forEach(u => {
        if (u.level === "L1") userLevelList[0].push(u.name);
        if (u.level === "L2") userLevelList[1].push(u.name);
        if (u.level === "L3") userLevelList[2].push(u.name);
        if (u.level === "L4") userLevelList[3].push(u.name);
        if (u.level === "L5") userLevelList[4].push(u.name);
      });
      this.setData({ userLevelList });
    });

    // 拉取草稿详情
    db.collection("shenpilist").doc(id).get().then(res => {
      const draft = res.data;
      this.setData({
        userInfo: {
          name: draft.submitterName,
          department: draft.submitterDepartment,
          phone: draft.submitterContact
        },
        approvalSubject: draft.approvalSubject,
        files: draft.uploadedFiles || [],
        approvers: [
          draft.firstReviewerName || null,
          draft.secondReviewerName || null,
          draft.thirdReviewerName || null,
          draft.fourthReviewerName || null,
          draft.fifthReviewerName || null
        ].filter(v => v !== undefined),
        remark: draft.remarks || ""
      });
    });
  },

  chooseFile() {
    wx.chooseMessageFile({
      count: 10,
      type: 'all',
      success: (res) => {
        this.setData({ files: res.tempFiles });
      }
    });
  },

  previewFile(e) {
    const index = e.currentTarget.dataset.index;
    const file = this.data.files[index];
    if (file.fileID) {
      wx.cloud.downloadFile({
        fileID: file.fileID,
        success: res => wx.openDocument({ filePath: res.tempFilePath })
      });
    } else {
      wx.openDocument({ filePath: file.path });
    }
  },

  onSubjectInput(e) { this.setData({ approvalSubject: e.detail.value }); },
  onRemarkInput(e) { this.setData({ remark: e.detail.value }); },

  onApproverChange(e) {
    const index = e.currentTarget.dataset.index;
    const value = this.data.userLevelList[index][e.detail.value];
    let approvers = this.data.approvers;
    approvers[index] = value;
    this.setData({ approvers });
  },

  addApprover() {
    let approvers = this.data.approvers;
    if (approvers.length < 5 && approvers[approvers.length - 1]) {
      approvers.push(null);
      this.setData({ approvers });
    } else {
      wx.showToast({ title: '请先选择前一审核人', icon: 'none' });
    }
  },

  removeApprover() {
    let approvers = this.data.approvers;
    if (approvers.length > 3) {
      approvers.pop();
      this.setData({ approvers });
    }
  },

  validateFields() {
    const { approvalSubject, files, approvers, remark } = this.data;
    const errors = {};
    if (!approvalSubject) errors.subject = true;
    if (files.length === 0) errors.files = true;
    if (!approvers[0]) errors.approver0 = true;
    if (!approvers[1]) errors.approver1 = true;
    if (!approvers[2]) errors.approver2 = true;
    if (!remark) errors.remark = true;

    this.setData({ validationErrors: errors });
    return Object.keys(errors).length === 0;
  },

  saveApproval() {
    this.saveDraft();
  },

  saveDraft() {
    const { files, approvers, approvalSubject, userInfo, remark, draftId } = this.data;
    wx.showLoading({ title: '保存中...' });

    const uploadTasks = files.map(file => {
      if (file.fileID) return Promise.resolve(file);
      return wx.cloud.uploadFile({
        cloudPath: 'approvals/' + Date.now() + '_' + file.name,
        filePath: file.path
      }).then(res => ({ name: file.name, fileID: res.fileID }));
    });

    Promise.all(uploadTasks).then(uploadedFiles => {
      db.collection("shenpilist").doc(draftId).update({
        data: {
          approvalSubject,
          uploadedFiles,
          reviewerLevelCount: approvers.length,
          firstReviewerName: approvers[0],
          secondReviewerName: approvers[1],
          thirdReviewerName: approvers[2],
          fourthReviewerName: approvers[3] || null,
          fifthReviewerName: approvers[4] || null,
          remarks: remark,
          approvalStatus: "草稿"
        }
      }).then(() => {
        wx.hideLoading();
        wx.showToast({ title: '草稿已更新', icon: 'success' });
      });
    });
  },

  submitApproval() {
    if (!this.validateFields()) {
      wx.showToast({ title: '请完整填写所有必填信息', icon: 'none' });
      return;
    }
    this.setData({ hasSubmitted: true });
    wx.showLoading({ title: '提交中...' });

    const { files, approvers, approvalSubject, remark, draftId } = this.data;
    const uploadTasks = files.map(file => {
      if (file.fileID) return Promise.resolve(file);
      return wx.cloud.uploadFile({
        cloudPath: 'approvals/' + Date.now() + '_' + file.name,
        filePath: file.path
      }).then(res => ({ name: file.name, fileID: res.fileID }));
    });

    Promise.all(uploadTasks).then(uploadedFiles => {
      db.collection("shenpilist").doc(draftId).update({
        data: {
          approvalSubject,
          uploadedFiles,
          reviewerLevelCount: approvers.length,
          firstReviewerName: approvers[0],
          firstReviewStatus: "待审核",
          secondReviewerName: approvers[1],
          secondReviewStatus: "待审核",
          thirdReviewerName: approvers[2],
          thirdReviewStatus: "待审核",
          fourthReviewerName: approvers[3] || null,
          fourthReviewStatus: approvers[3] ? "待审核" : null,
          fifthReviewerName: approvers[4] || null,
          fifthReviewStatus: approvers[4] ? "待审核" : null,
          remarks: remark,
          approvalStatus: "提交待审批"
        }
      }).then(() => {
        wx.hideLoading();
        wx.showToast({ title: '提交成功' });
        wx.navigateBack();
      });
    });
  }
});
