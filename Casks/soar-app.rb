# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "1.2.0"
  sha256 arm:   "7361e03108b2eecec7e6c332eb7d4ba63480dd2c4b12be81cd1d6eaf26220ec0",
         intel: "f39e1738248157cf6a790c20910fb6dcb3059d125870c8a04611621e90af07a2"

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
