# frozen_string_literal: true

# Written by scripts/brew-cask.sh on every release; edit that instead.
cask "soar-app" do
  arch arm: "arm64", intel: "amd64"

  version "1.2.1"
  sha256 arm:   "06c9eeded124be1e232a552e54be7b4963199ced7c6ff280ed7892b7d062619e",
         intel: "9b93f5a22ba001a298ba10284cdeb0baf9c93fa341882a41811326dc924c1a06"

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
