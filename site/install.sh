#!/bin/bash
# Variable Machine: install it, or update it, from Terminal with one line:
#
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash
#
# It downloads the newest release into ~/variable-machine (an update keeps your
# workspace: datasets, sets, adapters, models), makes a Variable Machine app in
# Applications, and opens it. After that, start it from the app, like any other.
#
# For one project on its own, name it after bash -s. It downloads that project's
# own copy (Latent Image, Transversal Research Engine, Dream Cards, Mawazo, Sound Style) into its own folder
# (~/latent-image, ~/transversal-research-engine,
# ~/dream-cards, ~/mawazo, ~/sound-style) and makes its app. A release
# without that copy gives Variable Machine instead, with an app that opens only
# the project:
#
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s latent
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s research
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s dream
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s mawazo
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s sound
#
# To put it somewhere else, on a drive for example, add --into and the folder to
# put it in. Quote a path with spaces. The next install or update goes to the same
# place without --into:
#
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s -- --into "/Volumes/My Drive"
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s dream --into "/Volumes/My Drive"
#
# Or --choose, to pick the folder in the Mac's own folder chooser when it runs:
#
#   curl -fsSL https://variablemachine.orpiment.studio/install.sh | bash -s dream --choose
#
# Why not just the zip: macOS won't open a script downloaded in a browser unless
# Apple has signed it. Files that curl downloads aren't marked as downloaded, so
# macOS opens them, and the app is made on this Mac, so it opens too.
#
# Every command it runs is shown with ▸ in front.

# Everything is inside main, so nothing runs until the whole file has arrived.
main() {
  set -u
  REPO="studio0rpiment/variable-machine"
  # The Applications folder; on a Mac where this user can't write there (not an
  # administrator), the Applications folder in their home folder.
  if [ -w /Applications ]; then APPS=/Applications; else APPS="$HOME/Applications"; fi
  # The words after bash -s: a project's name, and --into <folder>, in either order
  PROJECT=""
  INTO=""
  CHOOSE=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --into) [ $# -ge 2 ] && [ -n "$2" ] || { printf '\n\033[31m✗ --into needs a folder after it.\033[0m\n  For example: --into "/Volumes/My Drive"\n'; exit 1; }
        INTO="$2"; shift 2 ;;
      --into=*) INTO="${1#--into=}"; shift ;;
      --choose) CHOOSE=1; shift ;;
      --) shift ;;
      *) [ -z "$PROJECT" ] || { printf '\n\033[31m✗ One project at a time: %s or %s.\033[0m\n' "$PROJECT" "$1"; exit 1; }
        PROJECT="$1"; shift ;;
    esac
  done
  # The app to make: Variable Machine, or one project's
  # FOLDER is the project's copy: its zip on a release (latent-image-v0.5.5.zip) and its folder
  case "$PROJECT" in
    "") NAME="Variable Machine"; FOLDER="" ;;
    latent) NAME="Latent Image"; FOLDER="latent-image" ;;
    research) NAME="Transversal Research Engine"; FOLDER="transversal-research-engine" ;;
    dream) NAME="Dream Cards"; FOLDER="dream-cards" ;;
    mawazo) NAME="Mawazo"; FOLDER="mawazo" ;;
    sound) NAME="Sound Style"; FOLDER="sound-style" ;;
    *) printf '\n\033[31m✗ There is no project called %s here.\033[0m\n  Try latent, research, dream, mawazo or sound, or nothing for all of Variable Machine.\n' "$PROJECT"; exit 1 ;;
  esac

  bold() { printf '\033[1m%s\033[0m\n' "$1"; }
  say() { printf '%s\n' "$1"; }
  run() { printf '\033[32m▸ %s\033[0m\n' "$*"; "$@"; }
  stop() {
    printf '\n\033[31m✗ %s\033[0m\n' "$1"
    [ -n "${2:-}" ] && say "  $2"
    exit 1
  }

  echo
  bold "$NAME: install"
  echo

  [ "$(uname)" = "Darwin" ] || stop "This isn't a Mac." "$NAME runs on a Mac with Apple Silicon."
  [ "$(sysctl -n hw.optional.arm64 2>/dev/null)" = "1" ] \
    || stop "This Mac has an Intel processor." "$NAME trains models with MLX, which needs Apple Silicon (M1 or later)."
  MACOS="$(sw_vers -productVersion)"
  [ "${MACOS%%.*}" -ge 14 ] \
    || stop "macOS $MACOS is too old." "$NAME needs macOS 14 (Sonoma) or later: Apple menu → System Settings → General → Software Update."

  # ---- where it goes ----
  # --into is remembered, one file a copy, so the next install or update goes to the same place without it.
  PLACES="$HOME/.variable-machine/installed"
  if [ -n "$CHOOSE" ] && [ -z "$INTO" ]; then
    say "  Choose the folder to put $NAME in, in the window that opened."
    # The chooser opens over Terminal, the app in front, so it isn't hidden behind it.
    INTO="$(osascript -e "tell application (path to frontmost application as text) to POSIX path of (choose folder with prompt \"Where should $NAME go? A folder named ${FOLDER:-variable-machine} is made in it.\" default location (path to home folder))" 2>/dev/null)" \
      || stop "No folder was chosen." "Paste the line again to choose one, or leave out --choose to put it in your home folder."
    say "  $INTO"
    echo
  fi
  if [ -n "$INTO" ]; then
    case "$INTO" in "~") INTO="$HOME" ;; "~/"*) INTO="$HOME/${INTO#\~/}" ;; /*) ;; *) INTO="$PWD/$INTO" ;; esac
    INTO="${INTO%/}"
    [ -d "$INTO" ] || stop "There is no folder $INTO." "Is the drive plugged in? Make the folder first, or choose another."
    [ -w "$INTO" ] || stop "$INTO can't be written to." "Choose a folder of your own, or a drive you can write to."
    # A drive formatted for Windows as well (exFAT, FAT) can't hold the links a copy makes (to its models folder,
    # in its Python): say so now rather than fail halfway.
    MNT="$(df -P "$INTO" | awk 'NR==2{for(i=6;i<=NF;i++) printf "%s%s",$i,(i<NF?" ":"")}')"
    FS="$(mount | grep -F " on $MNT (" | sed 's/.* (\([^,)]*\).*/\1/' | head -1)"
    case "$FS" in exfat|msdos|ntfs) stop "$MNT is formatted $FS, for Windows as well as Macs." "$NAME needs a drive formatted for Macs (APFS or Mac OS Extended): choose another folder, or reformat the drive in Disk Utility (which erases it)." ;; esac
  fi

  # ---- the newest release ----
  bold "1. Finding the newest release"
  if [ -n "${VARIABLE_MACHINE_TAG:-}" ]; then
    RELEASE="$(curl -fsSL "https://api.github.com/repos/$REPO/releases/tags/$VARIABLE_MACHINE_TAG" 2>/dev/null)"
  else
    RELEASE="$(curl -fsSL "https://api.github.com/repos/$REPO/releases?per_page=1" 2>/dev/null)"
  fi
  TAG="${VARIABLE_MACHINE_TAG:-$(printf '%s' "$RELEASE" | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -1)}"
  [ -n "$TAG" ] || stop "GitHub didn't answer." "Check the internet connection and paste the line again."
  # The zips attached to the release (GitHub counts their downloads)
  ZIPS="$(printf '%s' "$RELEASE" | sed -n 's/.*"browser_download_url": *"\([^"]*\.zip\)".*/\1/p')"
  # a project's own copy, if this release has one
  ZIP_URL=""
  [ -n "$FOLDER" ] && ZIP_URL="$(printf '%s\n' "$ZIPS" | grep "/$FOLDER-[^/]*\.zip$" | head -1)"
  # The copy's folder: inside --into; else where the last install put it; else in the home folder.
  # (A --into that already ends in the copy's own folder name is that folder.)
  place() {
    if [ -n "$INTO" ]; then
      case "$INTO" in */"$1") printf '%s' "$INTO" ;; *) printf '%s/%s' "$INTO" "$1" ;; esac
    elif [ -n "${VARIABLE_MACHINE_HOME:-}" ]; then printf '%s' "$VARIABLE_MACHINE_HOME"
    elif [ -s "$PLACES/$1" ]; then cat "$PLACES/$1"
    else printf '%s/%s' "$HOME" "$1"
    fi
  }
  if [ -n "$ZIP_URL" ]; then
    DEST="$(place "$FOLDER")"
    PLACE_FILE="$PLACES/$FOLDER"
    LAUNCHER="$NAME.command"
  else
    # Variable Machine: its zip on the release, else GitHub's source zip
    ZIP_URL="$(printf '%s\n' "$ZIPS" | grep "/variable-machine-[^/]*\.zip$" | head -1)"
    [ -n "$ZIP_URL" ] || ZIP_URL="https://github.com/$REPO/archive/refs/tags/$TAG.zip"
    DEST="$(place variable-machine)"
    PLACE_FILE="$PLACES/variable-machine"
    LAUNCHER="Variable Machine.command"
    [ -n "$FOLDER" ] && say "  $TAG has no copy of $NAME on its own yet: installing Variable Machine, opened only on $NAME."
  fi
  say "  $TAG, into $DEST"
  [ -d "$(dirname "$DEST")" ] || stop "$(dirname "$DEST") isn't there." "Is the drive plugged in? Paste the line again with --into and the folder it should go in."
  echo
  # The app carries the version in its name (Variable Machine 0.5.0), so it is clear which one is installed.
  VERSION="${TAG#v}"
  APP="$APPS/$NAME $VERSION.app"

  # ---- download and unpack ----
  bold "2. Downloading it"
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  run curl -fL --progress-bar -o "$TMP/vm.zip" "$ZIP_URL" \
    || stop "The download didn't finish." "Check the internet connection and paste the line again."
  run unzip -q "$TMP/vm.zip" -d "$TMP" || stop "The download is damaged." "Paste the line again."
  SRC="$(find "$TMP" -mindepth 1 -maxdepth 1 -type d | head -1)"
  [ -f "$SRC/$LAUNCHER" ] || stop "The download doesn't look like $NAME." "Tell your teacher."
  echo

  # ---- into place ----
  if [ -d "$DEST" ]; then
    bold "3. Updating $DEST"
    say "  Your workspace (datasets, sets, adapters, models) stays as it is."
    # No --delete: whatever is already there, and isn't in the release, stays.
    run rsync -a "$SRC/" "$DEST/" || stop "The update didn't finish." "Close $NAME's Terminal window if it is open, then paste the line again."
  else
    bold "3. Putting it in $DEST"
    run mv "$SRC" "$DEST" || stop "It couldn't be put in $DEST."
  fi
  echo "$TAG" > "$DEST/.vm-version"
  mkdir -p "$PLACES" && printf '%s\n' "$DEST" > "$PLACE_FILE"
  echo

  # ---- the app ----
  bold "4. Making the $NAME app"
  [ -f "$DEST/$NAME.command" ] || stop "This download has no $NAME.command." "Tell your teacher: the project may be in a newer release."
  mkdir -p "$APPS"
  # this version's app, an earlier version's (Variable Machine 0.3.0.app) and one from before versions were in the name
  rm -rf "$APP" "$APPS/$NAME.app" "$APPS/$NAME "[0-9]*.app
  # an app left in the home folder's Applications by an earlier install
  [ "$APPS" = /Applications ] && rm -rf "$HOME/Applications/$NAME.app" "$HOME/Applications/$NAME "[0-9]*.app
  # The app opens the launcher in Terminal, where its progress and messages can be read;
  # if the launcher isn't there (a drive not plugged in), it says where it looked.
  run osacompile -o "$APP" \
    -e "set launcher to \"$DEST/$NAME.command\"" \
    -e "try" -e "do shell script \"test -e \" & quoted form of launcher" \
    -e "on error" -e "display dialog \"$NAME isn't where it was installed: \" & launcher & \". If it is on a drive, plug the drive in.\" buttons {\"OK\"} default button 1 with title \"$NAME\"" -e "return" -e "end try" \
    -e "do shell script \"open -a Terminal \" & quoted form of launcher" \
    || stop "The app couldn't be made." "You can still start it: in Finder, open $DEST and double-click $NAME.command."
  if [ -f "$DEST/scripts/app-icon.icns" ]; then
    cp "$DEST/scripts/app-icon.icns" "$APP/Contents/Resources/applet.icns"
    # macOS 26 takes an app's icon from Assets.car when Info.plist names one
    # (CFBundleIconName), so osacompile's default icon would win over the spiral.
    rm -f "$APP/Contents/Resources/Assets.car"
    /usr/libexec/PlistBuddy -c "Delete :CFBundleIconName" "$APP/Contents/Info.plist" >/dev/null 2>&1
  fi
  # the version in Finder's Get Info too
  /usr/libexec/PlistBuddy -c "Add :CFBundleShortVersionString string $VERSION" "$APP/Contents/Info.plist" >/dev/null 2>&1 \
    || /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $VERSION" "$APP/Contents/Info.plist" >/dev/null 2>&1
  codesign --force --sign - "$APP" >/dev/null 2>&1
  touch "$APP"
  say "  $APP"
  echo

  bold "Installed. Starting $NAME."
  say "  Next time, open $NAME like any other app: it is in $APPS (the Finder window"
  say "  that just opened), or press cmd-space and type $NAME. You can drag it to the Dock."
  say "  To update it later, paste the same line again. The new version's app takes this one's place;"
  say "  if you dragged this one to the Dock, drag the new one there too."
  echo
  # show it in Finder, so it is clear where it lives, then start it
  open -R "$APP"
  run open "$APP"
}

main "$@"
