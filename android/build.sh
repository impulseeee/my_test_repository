#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
dist="$(realpath "${1:-../qingsao/dist}")"
sdk="$(realpath "${MIAO_SDK_DIR:-../sdk}")"
tools="$sdk/android-15"
platform="$sdk/android-35/android.jar"
if [[ ! -f "$dist/index.html" || ! -f "$dist/icon-512.png" || ! -d "$dist/assets" ]]; then
    echo "Need built application in $dist first" >&2; exit 1
fi
base=$PWD
build="$(mktemp -d "$base/.staging.XXXXXX")"
trap 'rm -rf -- "$build"' EXIT
mkdir -p "$build"/{classes,dex,payload/assets/app,res/drawable-xxxhdpi}
cp -R res/* "$build/res/"
convert "$dist/icon-512.png" -resize 192x192 "$build/res/drawable-xxxhdpi/launcher.png"
for item in index.html icon.svg camera.webp manifest.webmanifest assets examples ocr; do
    cp -R "$dist/$item" "$build/payload/assets/app/"
done
cp "$dist"/icon-*.png "$build/payload/assets/app/"
"$tools"/aapt2 compile --dir "$build/res" -o "$build/resources.zip"
"$tools"/aapt2 link -o "$build/package.apk" --manifest AndroidManifest.xml -I "$platform" "$build/resources.zip"
java -jar "$sdk/ecj-3.38.0.jar" -1.8 -warn:-deprecation -encoding UTF-8 -proc:none -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -d "$build/classes" src/*.java
"$tools"/d8 --release --min-api 29 --lib "$platform" --output "$build/dex" "$build"/classes/app/miaosao/local/*.class
cp "$build/dex/classes.dex" "$build/payload/"
# Keep .traineddata.gz intact — aapt2 removes the .gz suffix by default.
(cd "$build/payload" && zip -q -X -r ../package.apk classes.dex assets)
"$tools"/zipalign -f 4 "$build/package.apk" "$build/aligned.apk"
keydir="${MIAO_KEYS_DIR:-$sdk/keys}"
mkdir -p "$keydir"
if [[ ! -f "$keydir/miao.p12" ]]; then
    openssl rand -hex 32 > "$keydir/password"
    keytool -genkeypair -keystore "$keydir/miao.p12" -storetype PKCS12 -alias miaosao \
        -keyalg RSA -keysize 3072 -validity 10000 -storepass:file "$keydir/password" -dname "CN=Miaosao Offline"
fi
"$tools"/apksigner sign --ks "$keydir/miao.p12" --ks-pass "file:$keydir/password" --v4-signing-enabled false --out "$build/miaosao.apk" "$build/aligned.apk"
"$tools"/apksigner verify --verbose --print-certs "$build/miaosao.apk"
"$tools"/zipalign -c 4 "$build/miaosao.apk"
"$tools"/aapt dump badging "$build/miaosao.apk" | sed -n "1,16p"
if "$tools"/aapt dump permissions "$build/miaosao.apk" | grep -q 'permission.INTERNET'; then
    echo "Unexpected internet permission" >&2
    exit 1
fi
python3 verify.py "$build/miaosao.apk"
mv "$build/miaosao.apk" ./miaosao.apk
sha256sum miaosao.apk
