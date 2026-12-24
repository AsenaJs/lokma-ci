set -euo pipefail

version=$1
name=$(cat "$(dirname "$0")/../package-name")
folder=$(mktemp -d)
cd "$folder"
echo '{"private":true}' > package.json
for try in $(seq 30); do
  npm install "$name@$version" --no-audit --no-fund --prefer-online --registry https://registry.npmjs.org/ && break
  [ "$try" != 30 ] || exit 1
  sleep 10
done
got=$(./node_modules/.bin/lokma --version)
echo "lokma --version from the registry: $got"
[ "$got" = "$version" ]
