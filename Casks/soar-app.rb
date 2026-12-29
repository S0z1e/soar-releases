# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "1.4.0"
  sha256 arm:   "cab091a9fad174885c6262dfa20c73eb2cfe1875511d57ea36be2c3626bd3b69",
         intel: "fca26cbf8ddda299877d679e7370f931e77a8b02755fac542e9471caf74f5482"

  url "https://github.com/S0z1e/soar-releases/releases/download/v#{version}/soar-#{version}-#{arch}.dmg"
  name "Soar"
  desc "macOS process-whitelist proxy client"
  homepage "https://github.com/S0z1e/soar-releases"

  livecheck do
    url :url
    strategy :github_latest
  end

  depends_on macos: :ventura

  app "Soar.app"

  caveats <<~EOS
    Soar builds are currently ad-hoc signed. If macOS Gatekeeper blocks
    opening the app, run:
      xattr -cr /Applications/Soar.app
  EOS
end
