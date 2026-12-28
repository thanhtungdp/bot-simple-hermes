import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { notFound } from '../../kernel/errors'

/** Khớp với `target` khi dựng gói connector. */
const MIN_NODE = 22
/** Bản tải về khi máy chưa có Node.js dùng được. */
const NODE = 'v24.24.0'
/** Lấy từ https://nodejs.org/dist/v24.24.0/SHASUMS256.txt, đổi cùng lúc với `NODE`. */
const NODE_SHA256 = {
  'darwin-arm64': 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14',
  'darwin-x64': '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272',
  'linux-arm64': 'b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8',
  'linux-x64': 'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937',
}

let file: Promise<{ body: Buffer; sha256: string }> | undefined

async function load() {
  // Trong image nằm cạnh `api.js`. Khi phát triển thì lấy từ gói connector đã dựng.
  const places = ['./connector.cjs', '../../../../../packages/connector/dist/connector.cjs']
  const path = places
    .map((place) => fileURLToPath(new URL(place, import.meta.url)))
    .find((place) => existsSync(place))
  if (!path) throw notFound('bản cài Connector')
  const body = await readFile(path)
  return { body, sha256: createHash('sha256').update(body).digest('hex') }
}

export function connectorFile() {
  file ??= load().catch((error) => {
    file = undefined
    throw error
  })
  return file
}

/** Chạy bằng `sh` có sẵn trên macOS và Linux. Không cần quyền root, không đụng gì ngoài thư mục riêng. */
export const installScript = (server: string) => `#!/bin/sh
# Connects this machine to Simple at ${server}
# Usage: curl -fsSL ${server}/connect | sh -s <code>
set -eu

SERVER='${server}'
NODE='${NODE}'

fail() { echo "Error: $1" >&2; exit 1; }

# A Node.js that can run the connector.
works() { "$1" -e 'process.exit(parseInt(process.versions.node) >= ${MIN_NODE} ? 0 : 1)' </dev/null >/dev/null 2>&1; }

# Sets NODE_BIN to the Node.js already on this machine.
find_node() {
  for FOUND in "$HOME_DIR/node/bin/node" "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node; do
    [ -n "$FOUND" ] && works "$FOUND" || continue
    # fnm, asdf và volta đưa ra lối tắt chỉ sống trong Terminal này, nên lấy file thật. Homebrew và snap
    # thì ngược lại: file thật nằm trong thư mục của từng phiên bản và mất khi nâng cấp.
    REAL=$("$FOUND" -p process.execPath </dev/null)
    case "$REAL" in
      */Cellar/* | /snap/*) NODE_BIN=$FOUND ;;
      *) NODE_BIN=$REAL ;;
    esac
    return 0
  done
  return 1
}

download_node() {
  echo 'Downloading Node.js (about 50 MB)...'
  NAME="node-$NODE-$OS-$CPU"
  curl -fsSL "https://nodejs.org/dist/$NODE/$NAME.tar.gz" -o "$HOME_DIR/node.tar.gz" ||
    fail 'could not download Node.js from nodejs.org.'
  if command -v sha256sum >/dev/null 2>&1; then
    GOT=$(sha256sum "$HOME_DIR/node.tar.gz" | cut -d' ' -f1)
  else
    GOT=$(shasum -a 256 "$HOME_DIR/node.tar.gz" | cut -d' ' -f1)
  fi
  [ "$GOT" = "$SHA" ] || fail 'the Node.js download is damaged. Run the command again.'
  rm -rf "$HOME_DIR/node.new" "$HOME_DIR/node"
  mkdir "$HOME_DIR/node.new"
  tar -xzf "$HOME_DIR/node.tar.gz" -C "$HOME_DIR/node.new" --strip-components=1
  mv "$HOME_DIR/node.new" "$HOME_DIR/node"
  rm -f "$HOME_DIR/node.tar.gz"
  "$HOME_DIR/node/bin/node" --version >/dev/null 2>&1 ||
    fail 'Node.js does not run here. macOS 13.5 or newer is needed.'
  NODE_BIN="$HOME_DIR/node/bin/node"
}

# Dịch vụ chạy qua file này, để gỡ hay đổi phiên bản Node.js của máy không làm Connector chết theo.
write_launcher() {
  cat > "$HOME_DIR/simple-connector.new" <<END
#!/bin/sh
export SIMPLE_CONNECTOR_HOME='$HOME_DIR'
for NODE in '$NODE_BIN' '$HOME_DIR/node/bin/node' node; do
  if "\\$NODE" -e 'process.exit(parseInt(process.versions.node) >= ${MIN_NODE} ? 0 : 1)' >/dev/null 2>&1; then
    exec "\\$NODE" '$HOME_DIR/connector.cjs' "\\$@"
  fi
done
echo 'Node.js ${MIN_NODE} or newer was not found. Run the command from Simple again.' >&2
sleep 60
exit 1
END
  chmod 700 "$HOME_DIR/simple-connector.new"
  mv "$HOME_DIR/simple-connector.new" "$HOME_DIR/simple-connector"
}

main() {
  CODE="\${1:-}"
  [ -n "$CODE" ] || fail 'the code is missing. Copy the whole command from Simple.'
  HOME_DIR="\${SIMPLE_CONNECTOR_HOME:-$HOME/.simple-connector}"

  case "$(uname -s)" in
    Darwin) OS=darwin ;;
    Linux) OS=linux ;;
    *) fail 'only macOS and Linux are supported.' ;;
  esac
  case "$(uname -m)" in
    arm64 | aarch64) CPU=arm64 ;;
    x86_64 | amd64) CPU=x64 ;;
    *) fail "this processor is not supported: $(uname -m)" ;;
  esac
  # Terminal chạy qua Rosetta báo x86_64 trên máy Apple Silicon.
  if [ "$OS" = darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ]; then
    CPU=arm64
  fi
  case "$OS-$CPU" in
${Object.entries(NODE_SHA256)
  .map(([name, sha]) => `    ${name}) SHA=${sha} ;;`)
  .join('\n')}
  esac

  umask 077
  mkdir -p "$HOME_DIR"
  chmod 700 "$HOME_DIR"
  if find_node; then
    echo "Using Node.js $("$NODE_BIN" --version) on this machine."
  else
    download_node
  fi

  curl -fsSL "$SERVER/connect/connector.cjs" -o "$HOME_DIR/connector.new" ||
    fail "could not reach $SERVER."
  mv "$HOME_DIR/connector.new" "$HOME_DIR/connector.cjs"
  write_launcher
  "$HOME_DIR/simple-connector" connect "$SERVER" "$CODE" </dev/null
}

# Gọi ở dòng cuối để tải dở thì không chạy gì.
main "$@"
`
