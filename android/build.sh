#!/usr/bin/env bash
# Android ilovani (WebView, oflayn) yig'ish. Kerak: aapt, dalvik-exchange (dx), zipalign, apksigner,
# android-23 platformasi (Ubuntu: apt install aapt apksigner zipalign android-sdk-platform-23 dalvik-exchange).
# Imzo kaliti repoda yo'q: KEYSTORE, KS_PASS, KS_ALIAS muhit o'zgaruvchilari bilan bering.
set -euo pipefail
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf obj out assets && mkdir -p obj out assets
python3 ../build_dist.py --only-app-assets assets
javac -source 8 -target 8 -bootclasspath "$JAR" -classpath "$JAR" -d obj src/uz/mibqidiruv/demo/MainActivity.java
dalvik-exchange --dex --min-sdk-version=24 --output=out/classes.dex obj
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$JAR" -0 mp4 -0 jpg -0 woff2 -0 gz -0 png -0 wasm -0 onnx -F out/unsigned.apk
(cd out && aapt add unsigned.apk classes.dex >/dev/null && zipalign -f -p 4 unsigned.apk aligned.apk)
apksigner sign --ks "${KEYSTORE:?}" --ks-pass "pass:${KS_PASS:?}" --ks-key-alias "${KS_ALIAS:?}" --out out/MIB_Qidiruv.apk out/aligned.apk
echo "Tayyor: android/out/MIB_Qidiruv.apk"
