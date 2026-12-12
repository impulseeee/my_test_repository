# 喵扫 · MiaoScan

手机拍照或从相册选图，自动裁边、校正透视、减淡阴影，合并导出多页 PDF。无需注册，免费使用，无广告、无水印。图片和文档保存在当前设备上。

**[直接打开喵扫网页版](https://impulseeee.github.io/my_test_repository/miaoscan/)** · [GitHub 下载页面](https://github.com/impulseeee/my_test_repository/releases/tag/miaoscan-v1.0.0)

## 安卓扫码下载

用手机相机扫描下方二维码，直接下载喵扫 1.0.0 安装包（8.9 MB，适用于 Android 10 及以上）。

<img src="docs/MiaoScan-Android-QR.png" width="300" alt="喵扫安卓安装包下载二维码" />

[查看高清二维码](https://raw.githubusercontent.com/impulseeee/my_test_repository/miaoscan/docs/MiaoScan-Android-QR.png) · [直接下载 APK](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan.apk)

## 下载 1.0.0

| 版本 | 适合的场景 |
| --- | --- |
| [Android 安装包](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan.apk) | Android 10 及以上。内置中英文识别组件，安装后可离线使用。 |
| [单文件离线版](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan.html) | 下载后用支持本地 HTML 和 JavaScript 的浏览器打开，可扫描和导出 PDF，不含文字识别。 |
| [完整网页部署包](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan-web.zip) | 解压后将整个目录放到 HTTPS 静态站点。iPhone 可用 Safari 打开站点并添加到主屏幕。 |
| [源码](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan-source.zip) | Web 和 Android 两端的源码、依赖清单和构建说明。 |
| [扫描效果和 PDF 样例](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/MiaoScan-checks.zip) | 查看自动裁边、图像增强和多页输出效果。 |
| [SHA-256 校验值](https://github.com/impulseeee/my_test_repository/releases/download/miaoscan-v1.0.0/SHA256SUMS.txt) | 检查下载文件是否完整。 |

## 扫描效果

下图为移动浏览器截图。中间是带阴影的倾斜测试图，右侧是应用校正和增强后的预览。

<p align="center">
  <img width="31%" alt="首页" src="docs/home390.png" />
  <img width="31%" alt="自动找边" src="docs/autocrop.png" />
  <img width="31%" alt="校正透视与增强后" src="docs/actual.png" />
</p>

## 快速上手

1. 选择「拍照扫描」或「相册导入」。尽量让纸张四边完整入镜，避免强反光。
2. 点击「裁剪」检查四个角，需要时可手动拖动。用「滤镜」切换原图、智能增强、灰度或黑白。
3. 点击「添加页」继续扫描，在「更多」里调整顺序、保存单页图片或提取中英文印刷体。
4. 点击「导出 PDF」，选择原图比例、A4 或 Letter 和清晰度。安卓安装版将 PDF 保存在手机的 `Download/喵扫` 文件夹。

导出的 PDF 按图像保留版面，提取的文字可另存为 TXT。文字识别结果需核对。安卓安装版和网页版各自保存文档，清理应用数据或卸载前请先导出重要文件。

## 构建

使用 Node.js 22.12 或更高版本。

```sh
cd qingsao
npm ci
npm run build
npm run preview
```

完整网页在 `qingsao/dist` 中，浏览器实时取景与离线缓存需要 HTTPS 或 localhost。网页首次使用文字识别时会从同一站点加载约 9 MB 的识别组件。Android 安装包包含识别组件，应用只申请相机权限。

- [网页构建与使用说明](qingsao/README.md)
- [Android 构建、签名及验证](android/README.md)

浏览器测试覆盖图片导入、四角裁剪、多页编辑、离线文字识别和 PDF 下载。安卓安装包已验证签名和资源，尚未在真机上测试安装、拍照和系统分享。
