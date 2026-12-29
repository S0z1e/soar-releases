# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "1.3.0"
  sha256 arm:   "31a371d15535f2579e634fcab328768d4281c758998a88e87e0f9b1d988c0ac0",
         intel: "16267000327b393f6f3b416730e895690683b62edbaa17bce03d0f0f5e999732"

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
