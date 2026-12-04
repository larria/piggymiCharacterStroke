# 咪猪头汉字笔画

输入或粘贴一个汉字即可查询。点击“听读音”播放普通话语音，点击“播放笔顺”观看动画，也可以用方向按钮或笔画缩略图查看指定的一笔。有已核对例词的多音字可以切换读音，并通过例词听发音。

## 本地运行

```sh
npm ci
npm run dev
```

打开终端显示的本地地址。用 `npm run build` 生成可部署到静态站点的 `dist/`，用 `npm run preview` 检查生产构建。应用无需后端和 API 密钥。普通话朗读使用浏览器的 Web Speech API，语音的可用性取决于浏览器和设备。

## 安装、离线与更新

用浏览器的「安装应用」或「添加到主屏幕」安装。首次联网打开站点后，单字拼音、示例笔顺和之后查询过的笔顺可离线使用。离线朗读需要浏览器提供已安装的本地普通话语音。

页脚的版本按钮用于检查更新。有新版本时，点击「有更新，点击安装」即可加载新版本，当前查询会保留。应用从 `package.json` 获取显示版本，发布时请先更新版本号。生产构建按内容生成 Service Worker 的发布标记。

## 发布到 GitHub Pages

提交并推送源代码后，运行 `npm run deploy`。该命令使用 `gh-pages` 将生产构建发布到远程 `gh-pages` 分支。仓库的 Pages 来源为该分支的根目录。

[咪猪头汉字笔画](https://larria.github.io/piggymiCharacterStroke/)

## 数据与素材

- 笔顺保留原项目的 SVG 轮廓与中线动画方式。构建从 `hanzi-writer-data` 装入 9,565 个简繁汉字的笔画数据，按字加载。数据来自 Make Me a Hanzi 和文鼎字体，许可文本随站点一并提供，见 `licenses/ARPHICPL.TXT`。
- 拼音来自 pinyin-pro。已核对的例词来自本地原项目 `piggymicharacter3`。应用图标使用提供的原图缩放生成。
- 界面图标来自 Lucide。pinyin-pro 和 Lucide 的许可文本也随构建输出。
