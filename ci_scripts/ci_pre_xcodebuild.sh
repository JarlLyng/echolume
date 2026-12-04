#!/bin/sh
#
# Xcode Cloud: runs before each xcodebuild action. For an archive (the action
# that ships to the App Store / TestFlight) this stops the build early, with a
# clear message, when the DSN is missing or malformed, rather than letting it
# fail later in the "Verify Sentry DSN for Release" build phase. Non-archive
# actions (build, test) do not require a DSN.

set -eu

action="${CI_XCODEBUILD_ACTION:-}"
if [ "$action" != "archive" ]; then
    exit 0
fi

case "${SENTRY_DSN:-}" in
    https://*@*)
        echo "SENTRY_DSN looks valid for archive."
        ;;
    *)
        echo "error: this is an archive build but SENTRY_DSN is missing or not a full https://...@... DSN. Set it on the Xcode Cloud workflow (Shared Environment Variables)."
        exit 1
        ;;
esac
