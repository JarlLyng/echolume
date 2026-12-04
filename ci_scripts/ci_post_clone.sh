#!/bin/sh
#
# Xcode Cloud: runs right after the repository is cloned, before resolving
# packages or building. A fresh clone has no Sentry.xcconfig (it is gitignored),
# so the base configuration's SENTRY_DSN would be empty and a Release archive
# would fail on the "Verify Sentry DSN for Release" build phase. This writes the
# file from the SENTRY_DSN environment variable set on the Xcode Cloud workflow.
#
# The DSN must never be committed. It lives only in the Xcode Cloud workflow's
# environment (App Store Connect > Xcode Cloud > Settings > Shared Environment
# Variables) and in this generated, gitignored file.

set -eu

repo="${CI_PRIMARY_REPOSITORY_PATH:-$PWD}"
dest="$repo/Sentry.xcconfig"

if [ -z "${SENTRY_DSN:-}" ]; then
    # No DSN on the workflow: write an empty config so Debug/test builds still
    # work. A Release archive will then be stopped by the build-phase guard.
    echo "warning: SENTRY_DSN is not set on this workflow; writing an empty Sentry.xcconfig (Release archives will fail the DSN guard)."
    printf 'SENTRY_DSN =\n' > "$dest"
    exit 0
fi

# xcconfig reads "//" as the start of a comment, so escape every "//" as "/$()/"
# ($() expands to nothing at build time). Matches Sentry.xcconfig.example.
escaped=$(printf '%s' "$SENTRY_DSN" | sed 's#//#/$()/#g')
printf 'SENTRY_DSN = %s\n' "$escaped" > "$dest"
echo "Wrote $dest from the SENTRY_DSN workflow variable."
