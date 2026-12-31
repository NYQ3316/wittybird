# 错题回顾 Web 接入

本机默认沿用 wittybird.review.v1，席位 0 至 3 存成字符串 1 至 4。本机模拟核对仅用于这些记录。长按空格、上键、回车或按住画面 1 秒确认，提前松开重新计时。切换小鸟不改变记录归属。入口计数为全部可出题记录之和。题库暂缺时保留原始存档，过滤失效题。

## 宿主接口

在进入对应模式前安装以下同源接口。身份服务需在可信端完成身份认证及数据授权，页面的 ID 比对仅用于交互拦截。

- window.reviewSeatId(seat) 返回知识抢答零基席位的稳定设备 ID，未绑定返回 null。组队沿用 teamSeatInput 的 id。两者均不带 device: 前缀，记录统一加此前缀。
- window.reviewProfile(player) 接收完整记录 ID，返回 {name, roleIndex, photo}，角色下标 0 至 3，photo 可省略。
- window.reviewStorage 可提供同步 getItem、setItem 的存档镜像。跨设备同步、并发冲突及写入确认由平台负责，写入失败须抛错。缺省仅保存在当前浏览器。
- 认证页调用 window.reviewInput({state,id})，id 为带 device: 前缀的完整记录 ID。state 支持 enter、tracking、raise、hold、ready、away、cancel、mismatch。仅接受与所选档案匹配的身份。hold 持续 1000ms 完成，放手发 raise，离开视野发 away。ready 代表宿主已完成核验，不能提前结束已启动的保持计时。
- 换角时发送 {id,left,right}，手放下发送两个 false，起跳发送 {id,jump:true}。答题时发送 {id,side} 选边，side 为 0 或 1，起跳仍用 jump。起跳按边沿发送一次。
- 升学选年级后直接进入共用准备页，window.schoolInput({state,id,photo}) 接收相同状态，允许匿名，换人重新计时。可选 photo 为头像，缺省按 ID 查询 reviewProfile。选角发送 {left,right,jump}。两模式均随机初始角色，原身份独立保留。

## 回归

运行 npm run review:test。浏览器用上下键选档、回车确认、空格模拟本机核对，左右键换角、空格入学。局内左右选边，空格提交，Esc 暂停。结算首次确认跳过动画，再次确认执行默认按钮。
