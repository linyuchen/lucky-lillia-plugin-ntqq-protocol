# Changelog

## 1.4.1 - 2026-12-31

- 升级 iOS / iPad 协议至 9.5.0、鸿蒙协议至 9.2.90，并按协议和账号隔离设备 GUID
- WebUI 退出登录时先向服务端发送 `StatusService.UnRegister` 主动下线，再断开连接并清理本地会话
- 修复 `getSelfNick` 回退查 UID 缺少 UIN 校验可能写入他人昵称的问题，并为 `0xfe1_2` 增加 `errorCode` 校验
- 修复非扫码协议误打扫码登录日志及滑块中继轮询遇到 HTML 响应刷报错日志的问题

## 1.4.0 - 2026-12-31

- 内置音乐卡片、链接分享卡片与 QQ 小程序大图卡片自签，优先自签并在失败时回退外置签名服务，通用消息新增原生卡片支持
- 新增离线消息同步与独立离线事件分发（#715）
- 新增群主变更事件上报并同步更新群成员角色缓存（#803）
- 新增群语音与群视频通话发起事件上报（#808）
- 拒绝加群申请支持同时加入群黑名单（#643）

## 1.3.2 - 2026-12-27

- 修复官方 QQ 机器人 Markdown 消息同时解析出服务端纯文本降级段导致正文重复的问题

## [1.3.1] - 2026-12-23

- 更新全平台生产环境原生模块（Windows / macOS / Linux glibc & musl / Android）
- 修复相同 authToken 重复调用 `setAuthToken` 导致签名请求中断的问题，以及在线状态同 token 重复初始化问题
- 恢复持久化会话时自动同步绑定原生签名客户端 UIN，避免扫码初始化后快速登录 UIN 错配
- 更新包作者信息

## [1.3.0] - 2026-12-21

- fix(logger): guard defaultFormatters for cordis 4.0.0-rc.15 compatibility
- feat: expand universal forward/notice events and migrate to Cordis 4 SDK

## [1.2.0] - 2026-12-18

- feat(qzone): add QZone API to the native web interface
- feat(harness): register QQ and QZone tools for the Harness AI
- fix(universal): no empty first line in quoted replies with paragraphs
- feat(harness): expose 37 more QQ and QZone tools to the Harness AI
- fix(harness): let anyone read group notices
- fix(harness): read group info without approval, in the chat's own group
- feat: add qq_forward_send, a forwarded-messages tool for the Harness AI

## [1.1.9] - 2026-12-11

- fix(dispatcher): fall back to alt_str1 for nudge action text
- perf(native): cache startup CRC checks and log load stage timings

## [1.1.8] - 2026-12-11

## What's Changed
* chore: point repository references at linyuchen by @linyuchen in https://github.com/linyuchen/lucky-lillia-plugin-ntqq-protocol/pull/4

## New Contributors
* @linyuchen made their first contribution in https://github.com/linyuchen/lucky-lillia-plugin-ntqq-protocol/pull/4

**Full Changelog**: https://github.com/linyuchen/lucky-lillia-plugin-ntqq-protocol/compare/v1.1.7...v1.1.8

## [1.1.7] - 2026-12-08

- feat(android): add android-arm64 pure-protocol support and release 1.1.7

## [1.1.6] - 2026-12-05

- feat(watch): align Watch 9.0.5 protocol, native O3/QIMEI/TLV544, and 7-platform bundle

## [1.1.5] - 2026-12-05

- fix(send): clean up temporary media files created by SendElement

## [1.1.4] - 2026-12-04

- fix(native): restore missing cache artifacts
- fix(media): recreate missing temporary directories
- fix(ffmpeg): retain active bridge bindings
- fix(database): pin compatible sql-utils version

## [1.1.3] - 2026-12-02

- feat(satori): decode received files as <file> elements
- fix(native): update protected Linux bundles and isolate PMHQ preloading

## [1.1.2] - 2026-12-01

- refactor: use standard npm metadata for native platform dependencies
