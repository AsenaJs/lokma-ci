#!/bin/bash
set -euo pipefail

[ -e /etc/lokma-test-machine ] || { echo "services.sh starts servers only inside the test machine" >&2; exit 1; }

pg=/services/postgres
rd=/services/redis
tests=/work/bun/test
pgbin=/usr/lib/postgresql/17/bin

in_pg() { chroot --userspec=1000:1000 "$pg" /usr/bin/env -i PATH="$pgbin:/usr/bin:/bin" LANG=en_US.utf8 TZ=UTC HOME=/tmp "$@"; }
in_rd() { chroot --userspec=1000:1000 "$rd" /usr/bin/env -i PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 TZ=UTC HOME=/tmp "$@"; }
put() { cp "$1" "$2"; chown 1000:1000 "$2"; chmod 600 "$2"; }

start_postgres() {
  local name=$1 port=$2 hba=$3 sql=$4
  shift 4
  in_pg cp -a /tmp/template "/tmp/$name"
  printf '%s\n' "$hba" > "$pg/tmp/$name/pg_hba.conf"
  printf '%s\n' "$sql" > "$pg/tmp/$name.sql"
  in_pg pg_ctl -D "/tmp/$name" -l "/tmp/$name.log" -w -o "-p $port -c listen_addresses=localhost -c unix_socket_directories=/tmp -c fsync=off -c full_page_writes=off -c jit=off -c max_wal_size=128MB -c dynamic_shared_memory_type=sysv -c timezone=Etc/UTC -c max_prepared_transactions=1000 -c max_connections=2000 $*" start > /dev/null || { cat "$pg/tmp/$name.log" >&2; return 1; }
  in_pg psql -q -h /tmp -p "$port" -U postgres -d postgres -v ON_ERROR_STOP=1 -f "/tmp/$name.sql" > /dev/null
}

in_pg initdb -D /tmp/template -U postgres --encoding=UTF8 --locale=en_US.utf8 --auth=trust --no-sync > "$pg/tmp/initdb.log" 2>&1 || { cat "$pg/tmp/initdb.log" >&2; exit 1; }

start_postgres plain 5432 'local all all trust
local replication all trust
host replication all 127.0.0.1/32 trust
host replication all ::1/128 trust
host all all all trust' "$(cat "$tests/docker/init-scripts/postgres/01-init.sql")"

mkdir "$pg/tmp/certs"
chown 1000:1000 "$pg/tmp/certs"
put "$tests/js/sql/docker-tls/server.crt" "$pg/tmp/certs/server.crt"
put "$tests/js/sql/docker-tls/server.key" "$pg/tmp/certs/server.key"
tls_hba='local all postgres trust
local all all trust'
for address in 0.0.0.0/0 ::/0; do
  tls_hba+="
hostssl all postgres $address trust
hostssl all bun_sql_test $address trust
hostssl all bun_sql_test_md5 $address md5
hostssl all bun_sql_test_scram $address scram-sha-256
hostssl replication all $address trust"
done
tls_hba+='
host all all all reject'
start_postgres tls 5433 "$tls_hba" "CREATE USER bun_sql_test;
SET password_encryption = 'md5';
CREATE USER bun_sql_test_md5 WITH PASSWORD 'bun_sql_test_md5';
SET password_encryption = 'scram-sha-256';
CREATE USER bun_sql_test_scram WITH PASSWORD 'bun_sql_test_scram';
CREATE DATABASE bun_sql_test;
GRANT ALL ON DATABASE bun_sql_test TO bun_sql_test;
ALTER DATABASE bun_sql_test OWNER TO bun_sql_test;" -c ssl=on -c ssl_cert_file=/tmp/certs/server.crt -c ssl_key_file=/tmp/certs/server.key

start_postgres auth 5434 "$(cat "$tests/docker/config/pg_hba_auth.conf")" "$(cat "$tests/docker/init-scripts/postgres-auth/01-init.sql")"

unified=$tests/js/valkey/docker-unified
mkdir "$rd/tmp/certs" "$rd/tmp/plain" "$rd/tmp/unified"
put "$unified/server.crt" "$rd/tmp/certs/server.crt"
put "$unified/server.key" "$rd/tmp/certs/server.key"
put "$unified/users.acl" "$rd/tmp/users.acl"
sed 's,/etc/redis/certs/,/tmp/certs/,; s,^aclfile .*,aclfile /tmp/users.acl,' "$unified/redis.conf" > "$rd/tmp/unified.conf"
chown 1000:1000 "$rd/tmp/plain" "$rd/tmp/unified" "$rd/tmp/certs"

redis_more=()
[ "$(uname -m)" != aarch64 ] || redis_more=(--ignore-warnings ARM64-COW-BUG)
in_rd redis-server --bind 127.0.0.1 --port 6381 --protected-mode no --dir /tmp/plain --daemonize yes --logfile /tmp/plain.log "${redis_more[@]}"
in_rd redis-server /tmp/unified.conf --dir /tmp/unified --daemonize yes --logfile /tmp/unified.log "${redis_more[@]}"
for port in 6381 6379; do
  for try in $(seq 100); do
    [ "$(in_rd redis-cli -p "$port" ping 2> /dev/null)" = PONG ] && break
    [ "$try" -lt 100 ] || { cat "$rd"/tmp/*.log >&2; exit 1; }
    sleep 0.1
  done
done

export BUN_TEST_SERVICE_postgres_plain=127.0.0.1:5432
export BUN_TEST_SERVICE_postgres_tls=127.0.0.1:5433
export BUN_TEST_SERVICE_postgres_auth=127.0.0.1:5434
export BUN_TEST_SERVICE_redis_plain=127.0.0.1:6381
export BUN_TEST_SERVICE_redis_unified=127.0.0.1
exec /start.sh "$@"
