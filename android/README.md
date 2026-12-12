# 喵扫 Android 离线安装包

支持 Android 10 及以上设备，建议使用较新的 Android System WebView。首次拍照需要相机权限。从相册导入时由系统选择器提供用户选中的文件。导出文件保存在手机内部共享存储的 `Download/喵扫` 目录。成功保存 PDF 后可轻点「分享」，从系统分享面板选择接收方。应用只为本次导出的 PDF 授予临时读取权限。

应用在本机运行，清单只声明了相机权限。网页、文档示例和中英文识别模型均打包在 APK 中。页面地址使用 Android 应用专属虚拟域名 `https://appassets.androidplatform.net/`，由 WebView 从 APK 的资源目录读取。清除数据或卸载前请导出重要扫描件。

## 从源码打包

在 Linux x86_64 下使用 Java 21（含 keytool）、Python 3、OpenSSL、ImageMagick 的 convert、curl、zip、unzip。先按网页项目说明生成 dist 目录。

1. 阅读并遵守 [Android SDK 条款](https://developer.android.com/studio/terms)。
2. 进入本目录运行 `bash prepare-sdk.sh`，下载并校验 Android 35 平台、Build Tools 35 和 Eclipse Java 编译器。
3. 运行 `bash build.sh /网页项目的绝对路径/dist`，生成并验证本目录中的 `miaosao.apk`。脚本会检查 APK 签名、对齐、权限、静态资源与网页引用。
4. 首次编译自动生成本地签名密钥。工具和密钥默认放在本目录旁的 `sdk` 和 `sdk/keys`，可用环境变量 `MIAO_SDK_DIR` 和 `MIAO_KEYS_DIR` 改成专用绝对路径。请单独备份签名密钥和密码文件，切勿将它们包含在公开源码中。

源码不包含原安装包的私钥。自己构建的新签名版本无法覆盖安装已有的不同签名版本。更换签名前先备份重要扫描件。
