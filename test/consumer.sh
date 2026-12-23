#!/bin/sh
# Installs the packed package beside one version of Monaco, as an app would, and type-checks an app
# that uses it.
# usage: test/consumer.sh MONACO_VERSION
set -eu

cd "$(dirname "$0")/.."
app=$(mktemp -d)
trap 'rm -rf "$app"' EXIT
npm pack --silent --pack-destination "$app" >/dev/null
cd "$app"

echo '{ "type": "module", "private": true }' > package.json
cat > app.ts <<'APP'
import * as monaco from "monaco-editor";
import { bloodLanguage, bloodLanguageConfiguration, bloodLanguageId, registerBlood } from "monaco-blood";

registerBlood(monaco);
monaco.languages.setMonarchTokensProvider(bloodLanguageId, bloodLanguage);
monaco.languages.setLanguageConfiguration(bloodLanguageId, bloodLanguageConfiguration);
APP
npm install --silent --ignore-scripts --no-audit --no-fund ./monaco-blood-*.tgz "monaco-editor@$1" typescript@7
for mode in "nodenext nodenext" "esnext bundler"; do
	npx --no-install tsc --noEmit --strict --target es2022 --lib es2022,dom \
		--module "${mode% *}" --moduleResolution "${mode#* }" app.ts
done
echo "works with monaco-editor $1"
