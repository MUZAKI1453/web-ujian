#!/bin/sh
set -eu

if [ "$#" -ne 1 ]; then
    echo "Usage: sh deploy/package-hostinger.sh /absolute/path/cbt.zip" >&2
    exit 1
fi
case "$1" in
    /*.zip) archive=$1 ;;
    *) echo "Pass an absolute .zip path." >&2; exit 1 ;;
esac
if [ -e "$archive" ]; then
    echo "Archive already exists: $archive" >&2
    exit 1
fi

cd "$(dirname "$0")/.."
if [ ! -f backend/dist/server.js ] || [ ! -f frontend/dist/index.html ]; then
    echo "Build the backend and frontend with npm run build first." >&2
    exit 1
fi

work=$(mktemp -d "${TMPDIR:-/tmp}/cbt-hostinger.XXXXXX")
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/backend/prisma" "$work/frontend"
cp -R backend/dist "$work/backend/"
cp -R frontend/dist "$work/frontend/"
cp -R backend/prisma/migrations "$work/backend/prisma/"
cp backend/prisma/schema.prisma "$work/backend/prisma/"
cp deploy/start-hostinger.cjs deploy/backup-hostinger.cjs "$work/"

node - "$work" <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const root = require('./package.json');
const backend = require('./backend/package.json');
const locked = require('./package-lock.json').packages;
const productionDependencies = { ...backend.dependencies, prisma: backend.devDependencies.prisma };
for (const [name, spec] of Object.entries(productionDependencies)) {
    if (spec.startsWith('https://')) continue;
    const entry = locked[`backend/node_modules/${name}`] || locked[`node_modules/${name}`];
    if (!entry?.version) throw new Error(`No locked version for ${name}`);
    productionDependencies[name] = entry.version;
}
const overrides = { ...root.overrides };
// The frontend is already built. Only Express and its runtime packages ship.
const manifest = {
    name: root.name,
    version: root.version,
    private: true,
    main: 'start-hostinger.cjs',
    scripts: {
        postinstall: 'prisma generate --schema backend/prisma/schema.prisma',
        start: 'node start-hostinger.cjs',
    },
    dependencies: productionDependencies,
    overrides,
};
fs.writeFileSync(path.join(process.argv[2], 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
JS

(
    cd "$work"
    npm install --package-lock-only --ignore-scripts --no-audit --no-fund
    npm audit --omit=dev
    zip -q -r "$archive" package.json package-lock.json start-hostinger.cjs backup-hostinger.cjs backend frontend
)
unzip -tq "$archive"
