# 《年级答题秀》Web v1.244 工作台

**[▶ 打开正式游戏 · v1.244](https://nyq3316.github.io/wittybird/)**　｜　[美术图册 · 2,174 张](./gallery/)　｜　[游戏配置](#游戏配置)　｜　[题库](#题库)　｜　[策划案](./01_需求/策划案/)

[需求进度 · 16 份](./board/requirements.md)　｜　[正式配置与题库](./board/config.md)　｜　[版本记录](./board/history.md)　｜　[资源变化](./board/changes.md)

[角色动作预览](./board/motions.md)　｜　[图片与字体检查](./board/audit.md)　｜　[音频索引 · 22,542 个](./board/audio.md)

上次核实的正式发布　2027-01-02 17:33 北京时间　·　[`a4dc32d1`](https://github.com/NYQ3316/wittybird/commit/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f)　·　[发布记录](https://github.com/NYQ3316/wittybird/actions/workflows/deploy-pages.yml)　·　[同步状态](https://github.com/NYQ3316/wittybird/actions/workflows/dashboard.yml)

> Revert &quot;升学挑战校内升级延长至4.2秒并展示目标年级 v1.245&quot;

## 界面总览

截图采自 Web v1.244，点击放大。需求来自工作台，素材与代码指向上方正式发布。

| 启动与设置 | 大厅与准备 |
|:---:|:---:|
| [![启动页](./screens/0.jpg)](./screens/0.jpg)<br>**启动页**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E7%AC%A8%E9%B8%9F%E5%85%88%E9%A3%9E_%E9%A1%B9%E7%9B%AE%E9%9C%80%E6%B1%82%E6%80%BB%E8%A7%88_V1.0.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-01/login) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/lake-lobby.js) | [![游戏大厅](./screens/1.jpg)](./screens/1.jpg)<br>**游戏大厅**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E7%AC%A8%E9%B8%9F%E5%85%88%E9%A3%9E_%E9%A1%B9%E7%9B%AE%E9%9C%80%E6%B1%82%E6%80%BB%E8%A7%88_V1.0.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/lobby-v11) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/lake-lobby.js) |
| [![题目数量](./screens/2.jpg)](./screens/2.jpg)<br>**题目数量**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E9%A2%98%E5%BA%93%E4%B8%8E%E8%A7%84%E5%88%99%E8%AF%B4%E6%98%8E_v1.19.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-02) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/lake-lobby.js) | [![起始年级](./screens/3.jpg)](./screens/3.jpg)<br>**起始年级**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E5%B9%B4%E7%BA%A7%E4%B8%8E%E6%9C%88%E4%BB%BD%E5%8C%B9%E9%85%8D%E9%80%89%E9%A2%98%E7%AD%96%E5%88%92%E6%96%B9%E6%A1%88_V1.0.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-03) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/lake-lobby.js) |
| [![玩家人数](./screens/4.jpg)](./screens/4.jpg)<br>**玩家人数**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E7%AC%A8%E9%B8%9F%E5%85%88%E9%A3%9E_%E9%A1%B9%E7%9B%AE%E9%9C%80%E6%B1%82%E6%80%BB%E8%A7%88_V1.0.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-04) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/lake-lobby.js) | [![准备入场](./screens/5.jpg)](./screens/5.jpg)<br>**准备入场**　[需求](./01_%E9%9C%80%E6%B1%82/%E7%AD%96%E5%88%92%E6%A1%88/%E7%AC%A8%E9%B8%9F%E5%85%88%E9%A3%9E_%E9%A1%B9%E7%9B%AE%E9%9C%80%E6%B1%82%E6%80%BB%E8%A7%88_V1.0.md) · [素材](https://github.com/NYQ3316/wittybird/tree/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-05) · [代码](https://github.com/NYQ3316/wittybird/blob/a4dc32d19ade8c0a984bdc159bff1e47f9ceb23f/03_%E4%BB%A3%E7%A0%81/src/ui/page-05-ready.js) |

## 草稿编辑区

下方为 `cms-trial` 编辑区，修改不会直接发布。请[核对分支差异](https://github.com/NYQ3316/wittybird/compare/main...cms-trial)，仅提交需要发布的文件。

## 游戏配置

| 配置 | 查看 | 修改 |
|---|---|---|
| 颁奖动作 | [award-motion-v1.8.1.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-11/award-motion-v1.8.1.json) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-11/award-motion-v1.8.1.json) |
| 大厅拼装（运行配置） | [assembly.js](https://github.com/NYQ3316/wittybird/blob/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/lobby-v11/assembly.js) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/lobby-v11/assembly.js) |
| 连答特效锚点 | [anchors.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/ui/question/page07-streak-v51/anchors.json) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/ui/question/page07-streak-v51/anchors.json) |
| 连答特效清单 | [manifest.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/ui/question/page07-streak-v51/manifest.json) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/ui/question/page07-streak-v51/manifest.json) |

大厅布局校验使用 [assembly.json](./03_代码/src/assets/ui/lobby-v11/assembly.json)，修改运行配置时需同步核对。

## 美术资源

[闹闹](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/characters/naonao-sequences) · [皮皮](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/characters/pipi-sequences) · [聪聪](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/characters/congcong-sequences) · [乐乐](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/characters/lele-sequences)

| 资源目录 | 内容 |
|---|---|
| [角色](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/characters) | 四个角色的动作序列帧 |
| [组队竞答](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/team) | 组队准备、赛场和结算素材 |
| [页面美术、字体与视频](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui) | 大厅、选科、排行榜及页面专用字体 |
| [通用界面](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/ui) | 题板、头像及连答特效 |
| [通用角色](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/characters) | 角色共用图 |
| [通用背景](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/shared/backgrounds) | 湖畔、昼夜与四季场景 |
| [举手提示](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/ui/a2) | 双手和右手提示 |
| [错题回顾](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/ui/review) | 错题回顾插图与界面文件 |
| [通用字体](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/fonts) | 游戏共用字库 |
| [正式题图](https://github.com/NYQ3316/wittybird/tree/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-images) | 选项图和共用题图 |

[开场视频](https://github.com/NYQ3316/wittybird/blob/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-01/login/startup.mp4) · [选科图标](https://github.com/NYQ3316/wittybird/tree/cms-trial/03_%E4%BB%A3%E7%A0%81/src/assets/ui/page-06/v36/icons)

## 题库

| 配置 | 查看 | 修改 |
|---|---|---|
| 正式题库 | [question-bank.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-bank.json) | [在 github.dev 编辑](https://github.dev/NYQ3316/wittybird/blob/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-bank.json) |
| 题库结构规范 | [question-bank.schema.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-bank.schema.json) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-bank.schema.json) |
| 题图索引 | [question-image-index.json](https://github.com/NYQ3316/wittybird/blob/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-image-index.json) | [编辑](https://github.com/NYQ3316/wittybird/edit/cms-trial/04_%E9%85%8D%E7%BD%AE/%E6%B8%B8%E6%88%8F%E9%85%8D%E7%BD%AE/question-image-index.json) |

题库约 4.9 MB，网页预览可能受限。修改题图时同步核对[选项图](./04_配置/游戏配置/question-images/option/)和[共用图](./04_配置/游戏配置/question-images/shared/)对应的索引。提交前确认目标分支为 `cms-trial`。
