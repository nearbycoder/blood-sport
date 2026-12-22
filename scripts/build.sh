#!/bin/sh
# Check, test and build the Blood engine into web/wasm/bloodsport.wasm.
set -eu
cd "$(dirname "$0")/../engine"
PATH="$HOME/.blood/bin:$PATH"
# Homebrew keeps wasm-ld out of PATH.
for d in /opt/homebrew/opt/lld/bin /opt/homebrew/opt/lld@22/bin /usr/lib/llvm-*/bin; do
  [ -x "$d/wasm-ld" ] && PATH="$PATH:$d"
done
export PATH
blood check
[ "${1:-}" = "--no-test" ] || blood test
mkdir -p ../web/wasm
blood build sport.root --emit cdylib --target wasm32-unknown-unknown -o ../web/wasm/bloodsport.wasm
chmod 644 ../web/wasm/bloodsport.wasm
ls -l ../web/wasm/bloodsport.wasm
