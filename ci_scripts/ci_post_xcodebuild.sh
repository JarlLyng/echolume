#!/bin/sh
#
# Xcode Cloud: runs after each xcodebuild action. On an archive it uploads the
# build's dSYMs to Sentry so crash reports are symbolicated. This is best effort
# and never fails the build: a shipped release must not be blocked by a symbol
# upload, and dSYMs can always be uploaded later from the Xcode Organizer.
#
# Needs these on the Xcode Cloud workflow's environment:
#   SENTRY_AUTH_TOKEN  (secret) - an auth token with project:releases scope
#   SENTRY_ORG         - the Sentry org slug
#   SENTRY_PROJECT     - the Sentry project slug
# If any is missing the upload is skipped with a note.

set -u

if [ "${CI_XCODEBUILD_ACTION:-}" != "archive" ]; then
    exit 0
fi

if [ -z "${SENTRY_AUTH_TOKEN:-}" ] || [ -z "${SENTRY_ORG:-}" ] || [ -z "${SENTRY_PROJECT:-}" ]; then
    echo "note: SENTRY_AUTH_TOKEN, SENTRY_ORG or SENTRY_PROJECT not set; skipping dSYM upload."
    exit 0
fi

if ! command -v sentry-cli >/dev/null 2>&1; then
    echo "Installing sentry-cli..."
    if ! brew install getsentry/tools/sentry-cli; then
        echo "note: sentry-cli install failed; skipping dSYM upload."
        exit 0
    fi
fi

# Prefer the archive's own dSYMs; fall back to DerivedData.
search_path="${CI_ARCHIVE_PATH:-${CI_DERIVED_DATA_PATH:-$PWD}}"
echo "Uploading dSYMs from $search_path ..."
if sentry-cli debug-files upload --org "$SENTRY_ORG" --project "$SENTRY_PROJECT" "$search_path"; then
    echo "dSYM upload done."
else
    echo "note: dSYM upload failed; continuing (dSYMs can be uploaded later from the Xcode Organizer)."
fi

exit 0
