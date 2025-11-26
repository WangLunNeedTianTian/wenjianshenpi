const app = getApp();

Page({
  data: {
    userInfo: {}, 
    files: [],   // 本地选择的文件
    approvers: [null, null, null],
    userLevelList: [[], [], [], [], []],
    remark: "",
    approvalSubject: "",
    hasSubmitted: false, 
    validationErrors: {}
  },

  onLoad() {
    if (app.globalData.userInfo) {
      this.setData({ userInfo: app.globalData.userInfo });
    } else {
      const db = wx.cloud.database();
      db.collection("users").doc(app.globalData.openid).get().then(res => {
        this.setData({ userInfo: res.data });
      });
    }

    const db = wx.cloud.database();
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
  },

  chooseFile() {
    wx.showActionSheet({
      itemList: ['从聊天文件选择', '从手机相册选择'],
      success: (res) => {
        const tapIndex = res.tapIndex;
  
        // 0：从聊天文件选择
        if (tapIndex === 0) {
          wx.chooseMessageFile({
            count: 10,
            type: 'all',
            success: (r) => {
              // 直接使用 chooseMessageFile 的 tempFiles
              this.setData({ files: r.tempFiles });
            }
          });
        }
  
        // 1：从手机相册选择（仅图片）
        if (tapIndex === 1) {
          wx.chooseImage({
            count: 10,
            sizeType: ['original', 'compressed'],
            sourceType: ['album', 'camera'],
            success: (r) => {
              // r.tempFiles 结构：[{ path, size }]
              const imageFiles = r.tempFiles.map(f => {
                const path = f.path;
                // 用路径最后一段模拟一个文件名，带上后缀
                const name = path.substring(path.lastIndexOf('/') + 1) || 'image.jpg';
                return {
                  name,        // 给后续 checkFileTypes / 上传使用
                  path,        // 和 chooseMessageFile 一样的字段名
                  size: f.size
                };
              });
  
              // 如果希望“追加”文件而不是覆盖：
              const oldFiles = this.data.files || [];
              this.setData({ files: oldFiles.concat(imageFiles) });
            }
          });
        }
      }
    });
  },

  previewFile(e) {
    const index = e.currentTarget.dataset.index;
    const file = this.data.files[index];
    if (file.fileID) {
      wx.cloud.downloadFile({
        fileID: file.fileID,
        success: res => {
          wx.openDocument({ filePath: res.tempFilePath });
        }
      });
    } else {
      wx.openDocument({ filePath: file.path });
    }
  },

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

  onRemarkInput(e) { this.setData({ remark: e.detail.value }); },
  onSubjectInput(e) { this.setData({ approvalSubject: e.detail.value }); },

  // ⭐ 新增：文件格式校验（只允许：Word、PDF、图片、文本）
  // 允许的后缀：doc, docx, pdf, jpg, jpeg, png, bmp, gif, txt
  checkFileTypes() {
    const { files } = this.data;

    // 没上传文件的情况交给 validateFields 去提示“必填”
    if (!files || files.length === 0) return true;

    const allowExt = ['doc', 'docx', 'pdf', 'jpg', 'jpeg', 'png', 'bmp', 'gif', 'txt'];

    let hasInvalid = false;
    files.forEach(file => {
      const name = file.name || '';
      const match = name.match(/\.([^.]+)$/);
      if (!match) {
        hasInvalid = true; // 没有后缀名直接视为不合规
        return;
      }
      const ext = match[1].toLowerCase();
      if (!allowExt.includes(ext)) {
        hasInvalid = true;
      }
    });

    if (hasInvalid) {
      // 标记上传区域为错误状态
      const validationErrors = this.data.validationErrors || {};
      validationErrors.files = true;
      this.setData({ validationErrors });

      wx.showToast({
        title: '上传的文件格式有错误',
        icon: 'none'
      });
      return false;
    }

    // 格式正常时，如果之前 files 有错误标记，清掉它
    const validationErrors = this.data.validationErrors || {};
    if (validationErrors.files) {
      delete validationErrors.files;
      this.setData({ validationErrors });
    }

    return true;
  },

  validateFields() {
    const { approvalSubject, files, approvers, remark } = this.data;
    const errors = {};

    if (!approvalSubject) errors.subject = true;
    if (files.length === 0) errors.files = true; // 没有上传文件
    if (!approvers[0]) errors.approver0 = true;
    if (!approvers[1]) errors.approver1 = true;
    if (!approvers[2]) errors.approver2 = true;
    if (!remark) errors.remark = true;

    this.setData({ validationErrors: errors });
    return Object.keys(errors).length === 0;
  },

  // ⭐ 修改：保存前先校验文件格式
  saveApproval() {
    // 先检查文件格式，不合格直接拦截
    if (!this.checkFileTypes()) {
      return;
    }

    if (!this.validateFields()) {
      wx.showToast({ title: '您输入的信息为空或不完整', icon: 'none' });
      return;
    }
    this.saveDraft(true);
  },

  onUnload() {
    const { approvalSubject, files, approvers, remark, hasSubmitted } = this.data;
    if (!hasSubmitted) {
      if (approvalSubject || files.length > 0 || approvers.some(a => a) || remark) {
        this.saveDraft();
      }
    }
  },

  // ✅ 草稿保存逻辑（仍然只保存为草稿）
  saveDraft(force = false) {
    const { files, approvers, approvalSubject, userInfo, remark } = this.data;

    // 如果所有内容都为空，就不保存
    if (!force && !approvalSubject && files.length === 0 && approvers.every(a => !a) && !remark) {
      return;
    }

    wx.showLoading({ title: '已保存至草稿箱' });

    const uploadTasks = files.map(file => wx.cloud.uploadFile({
      cloudPath: 'approvals/' + Date.now() + '_' + file.name,
      filePath: file.path
    }).then(res => ({
      name: file.name,
      fileID: res.fileID
    })));

    Promise.all(uploadTasks).then(uploadedFiles => {
      const db = wx.cloud.database();
      db.collection('shenpilist').add({
        data: {
          submitterName: userInfo.name,
          submitterDepartment: userInfo.department,
          submitterContact: userInfo.phone,
          submitTime: this.formatDate(new Date()),
          approvalSubject,
          uploadedFiles,
          reviewerLevelCount: approvers.length,
          firstReviewerName: approvers[0],
          firstReviewStatus: approvers[0] ? "待审核" : null,
          secondReviewerName: approvers[1],
          secondReviewStatus: approvers[1] ? "待审核" : null,
          thirdReviewerName: approvers[2],
          thirdReviewStatus: approvers[2] ? "待审核" : null,
          fourthReviewerName: approvers[3] || null,
          fourthReviewStatus: approvers[3] ? "待审核" : null,
          fifthReviewerName: approvers[4] || null,
          fifthReviewStatus: approvers[4] ? "待审核" : null,
          remarks: remark,
          approvalStatus: "草稿"   // 🔥 永远只保存草稿
        }
      }).then(() => {
        wx.hideLoading();
        wx.showToast({ title: '草稿已保存', icon: 'success' });
      });
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({ title: '保存失败', icon: 'none' });
    });
  },

  // ⭐ 修改：提交前也要先校验文件格式
  submitApproval() {
    // 先检查文件格式，不合格直接拦截
    if (!this.checkFileTypes()) {
      return;
    }

    if (!this.validateFields()) {
      wx.showToast({ title: '请完整填写所有必填信息', icon: 'none' });
      return;
    }

    this.setData({ hasSubmitted: true });
    wx.showLoading({ title: '上传中...' });

    const { files, approvers, approvalSubject, remark, userInfo } = this.data;
    const uploadTasks = files.map(file => wx.cloud.uploadFile({
      cloudPath: 'approvals/' + Date.now() + '_' + file.name,
      filePath: file.path
    }).then(res => ({
      name: file.name,
      fileID: res.fileID
    })));

    Promise.all(uploadTasks).then(uploadedFiles => {
      const db = wx.cloud.database();
      db.collection('shenpilist').add({
        data: {
          submitterName: userInfo.name,
          submitterDepartment: userInfo.department,
          submitterContact: userInfo.phone,
          submitTime: this.formatDate(new Date()),
          approvalSubject,
          uploadedFiles,
          reviewerLevelCount: approvers.length,
          firstReviewerName: approvers[0],
          firstReviewStatus: "待审核",
          firstOpinion: null,
          secondReviewerName: approvers[1],
          secondReviewStatus: "待审核",
          secondOpinion: null,
          thirdReviewerName: approvers[2],
          thirdReviewStatus: "待审核",
          thirdOpinion: null,
          fourthReviewerName: approvers[3] || null,
          fourthReviewStatus: approvers[3] ? "待审核" : null,
          fourthOpinion: null,
          fifthReviewerName: approvers[4] || null,
          fifthReviewStatus: approvers[4] ? "待审核" : null,
          fifthOpinion: null,
          remarks: remark,
          approvalStatus: "提交待审批"
        }
      }).then(() => {
        wx.hideLoading();
        wx.showToast({ title: '提交成功' });
        wx.navigateBack();
      });
    }).catch(() => {
      wx.hideLoading();
      wx.showToast({ title: '上传失败', icon: 'none' });
    });
  },

  formatDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const ss = String(date.getSeconds()).padStart(2, '0');
    return `${y}年${m}月${d}日 ${hh}:${mm}:${ss}`;
  }
});
