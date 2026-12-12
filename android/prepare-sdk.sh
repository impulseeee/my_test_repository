#!/usr/bin/env bash
# Local, verified tool downloads for Linux x86_64. No global installs.
set -euo pipefail
umask 077
cd "$(dirname "$0")"
sdk="${MIAO_SDK_DIR:-../sdk}"
mkdir -p "$sdk"
cd "$sdk"
fetch() {
    local url="$1" hash="$2" file="${1##*/}"
    if [[ ! -f "$file" ]]; then
        curl -fLsS --retry 2 "$url" -o "$file.tmp"
        printf '%s  %s\n' "$hash" "$file.tmp" | sha256sum -c -
        mv "$file.tmp" "$file"
    fi
    printf '%s  %s\n' "$hash" "$file" | sha256sum -c -
}
fetch https://dl.google.com/android/repository/build-tools_r35_linux.zip bd3a4966912eb8b30ed0d00b0cda6b6543b949d5ffe00bea54c04c81e1561d88
fetch https://dl.google.com/android/repository/platform-35_r02.zip 0988cacad01b38a18a47bac14a0695f246bc76c1b06c0eeb8eb0dc825ab0c8e0
fetch https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.38.0/ecj-3.38.0.jar 97c566b120009c203a2fc8b291f4a9adbc171cf1ccb70f06f6b4e1828c00ce8e
unzip -qo build-tools_r35_linux.zip
unzip -qo platform-35_r02.zip
