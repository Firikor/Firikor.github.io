#!/bin/bash
# Elysium's two bundles. Run this after changing anything in assets/js/elysium-*.js or assets/js/world/, and commit what it writes.
# The separate files stay: they are what you edit, and what the server (supabase/functions/elysium-act) reads.
set -e; cd "$(dirname "$0")/.."; ES="${ESBUILD:-npx -y esbuild@0.24.0}"
(cd assets/js && while read -r f; do cat "$f"; printf '\n;\n'; done < ../../tools/elysium.list) | $ES --minify --target=es2019 --charset=utf8 --legal-comments=none > assets/js/elysium.min.js
$ES assets/js/world/main.js --bundle --format=esm --external:three '--external:three/addons/*' --minify --target=es2022 --charset=utf8 --legal-comments=none --outfile=assets/js/world.min.js --log-level=warning
