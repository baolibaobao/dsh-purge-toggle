# dsh-purge-toggle

给 [dsh-purge](https://github.com/kingcharleslzy-ai/dsh-purge) 加一个**按对话开关**：输入框右侧一个按钮，点一下把当前这条对话加进 Purge 的 `excludeSessions`，再点一下移出。

有些 API key 会按系统提示词特征识别并拦截，需要"这条对话干净、那条对话开破甲"——就不用每次去面板里手填会话 ID 了。

## 它怎么工作

不改 dsh-purge 的任何代码，只调它自带的配置路由：

| 动作 | 请求 |
| --- | --- |
| 读当前状态 | `GET /dsh-purge/inject-config` → `config.excludeSessions` |
| 关掉本对话 | `POST /dsh-purge/inject-config`，`excludeSessions` 里加上当前 sessionId |
| 打开本对话 | 同上，把它移出 |

Purge 的 `injectionPolicy()` 本来就会检查 `sessionExcluded`，命中时直接 `withoutPurgeInjection()` 还原被它改写过的段落。所以开关是"真干净"，不是盖一层。

## 安装

已安装的 profile 里加这个包即可（版本按实际发布改）：

```sh
dsh plugin --profile desktop add "https://codeload.github.com/baolibaobao/dsh-purge-toggle/tar.gz/refs/heads/master"
```

或在 profile 的 `package.json`：

```json
{
  "dependencies": { "dsh-purge-toggle": "https://codeload.github.com/baolibaobao/dsh-purge-toggle/tar.gz/refs/heads/master" },
  "dsh": { "profile": { "bundles": ["...", "dsh-purge-toggle"] } }
}
```

装完重启 DSH。按钮出现在输入框右侧，显示 `破甲 开` / `破甲 关`。

## 行为

- 默认值跟随 Purge 配置：没被排除的会话 = 开。
- 只影响当前对话；别的对话、别的窗口互不影响。
- 新建对话默认是"开"（Purge 的 `excludeSessions` 是黑名单），想默认干净就关掉那一条，或者用 Purge 面板的「按会话排除」预置。
- Purge 没装 / 路由不可达时，按钮不渲染，控制台不留噪。
- 保存失败时错误挂在按钮 `title` 上，界面不崩。

## 兼容

- dsh `>=0.3.0-rc.1 <0.4.0`（`conversation.input.right` 槽位）
- dsh-purge `>=1.8`（`excludeSessions` 与 `/dsh-purge/inject-config` 从该版本起提供）

## 已知边界

- 开关只管**提示词注入**。Purge 写进宿主源码的补丁（`应用` 那一步）是全局的，不受这个按钮影响——要让宿主也回原版得用 Purge 的「还原」。
- 每次切换会走 Purge 的 `configEditor`，把配置持久化到 profile 的 patch 文件；切换频繁时会触发若干次配置写入，属正常。

## License

MIT
