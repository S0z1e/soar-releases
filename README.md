# soar-releases

Soar's public release builds and self-hosted Homebrew Cask tap live here.

## Download

Download the latest macOS DMG from [GitHub Releases](https://github.com/S0z1e/soar-releases/releases/latest):

- **Apple Silicon (M1–M4)**: `soar-<version>-arm64.dmg`
- **Intel**: `soar-<version>-amd64.dmg`
- **Checksums**: `SHA256SUMS.txt`

## Install with Homebrew

```sh
brew tap S0z1e/soar https://github.com/S0z1e/soar-releases
brew install --cask --no-quarantine S0z1e/soar/soar
```

Upgrade later with:

```sh
brew update && brew upgrade --cask --no-quarantine soar
```

> Current builds are ad-hoc signed (`-sign "-"`). If you installed from a DMG and macOS Gatekeeper blocks the app on first launch, run:
>
> ```sh
> xattr -cr /Applications/Soar.app
> ```
