#!/usr/bin/env bash
set -euo pipefail

# Glance Teleprompter installer for Ubuntu 24.04+ (amd64)
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/pavankotti/glance/main/install.sh | bash

REPO="pavankotti/glance"
VERSION="1.0.0"
DEB_NAME="glance-teleprompter_${VERSION}_amd64.deb"
URL="https://github.com/${REPO}/releases/download/v${VERSION}/${DEB_NAME}"
TMP_DEB="$(mktemp --suffix=.deb)"

cleanup() {
  rm -f "${TMP_DEB}"
}
trap cleanup EXIT

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "Error: Glance currently supports Ubuntu Linux (x86_64)." >&2
  exit 1
fi

ARCH="$(uname -m)"
if [[ "${ARCH}" != "x86_64" ]]; then
  echo "Error: Unsupported architecture '${ARCH}'. Only x86_64/amd64 is packaged right now." >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required. Install it with: sudo apt install curl" >&2
  exit 1
fi

echo "Downloading Glance v${VERSION}..."
curl -fL --progress-bar "${URL}" -o "${TMP_DEB}"

echo "Installing ${DEB_NAME}..."
sudo apt install -y "${TMP_DEB}"

# Ubuntu 24.04 AppArmor restricts unprivileged user namespaces; ensure Electron's
# chrome-sandbox binary has the required SUID permissions for normal user launch.
if [[ -f /opt/Glance/chrome-sandbox ]]; then
  sudo chown root:root /opt/Glance/chrome-sandbox
  sudo chmod 4755 /opt/Glance/chrome-sandbox
fi

echo ""
echo "Glance v${VERSION} is installed!"
echo "Launch it from your Applications menu or run: glance-teleprompter"
