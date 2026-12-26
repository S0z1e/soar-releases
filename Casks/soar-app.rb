# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "1.0.0"
  sha256 arm:   "f7c24ee7f99d490f974bf1f7b8f4799d47ac5bae5f64faf58af37d559c393ae4",
         intel: "a7529c1071a6322c705e9cff352b83c8f4817880a503f97392ed8bb2bc7e67ab"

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
