#!/bin/sh
# brew-cask.sh VERSION ARM64_SHA256 AMD64_SHA256
# Prints Casks/soar-app.rb for a published release on stdout.
set -eu

if [ "$#" -ne 3 ]; then
    echo "usage: $0 VERSION ARM64_SHA256 AMD64_SHA256" >&2
    exit 1
fi

v=${1#v}
arm64=$2
amd64=$3

case $v in
    *[!0-9.]* | '' | .* | *.)
        echo "not a version: $v" >&2
        exit 1
        ;;
esac

for s in "$arm64" "$amd64"; do
    case $s in
        *[!0-9a-f]*)
            echo "not a lowercase hex sha256: $s" >&2
            exit 1
            ;;
    esac
    [ "${#s}" -eq 64 ] || {
        echo "sha256 must be 64 hex chars: $s" >&2
        exit 1
    }
done

cat <<EOF
# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "$v"
  sha256 arm:   "$arm64",
         intel: "$amd64"

  url "https://github.com/S0z1e/soar-releases/releases/download/v#{version}/soar-#{version}-#{arch}.dmg"
  name "Soar"
  desc "macOS process-whitelist proxy client"
  homepage "https://github.com/S0z1e/soar-releases"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: ">= :ventura"

  app "Soar.app"

  caveats <<~EOS
    Soar builds are currently ad-hoc signed. If macOS Gatekeeper blocks
    opening the app, install with --no-quarantine or run:
      xattr -cr /Applications/Soar.app
  EOS
end
EOF
