#!/bin/sh
set -eu

if ! printf '%s\n' "$NIBIRU_DOMAIN" | grep -Eq '^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z0-9]+(-[a-z0-9]+)*$'; then
  echo 'NIBIRU_DOMAIN must be a lowercase DNS name.' >&2
  exit 1
fi

config=/etc/nginx/conf.d
cert_dir="/etc/letsencrypt/live/$NIBIRU_DOMAIN"
rm -f "$config/default.conf" "$config/https.conf"
envsubst '${NIBIRU_DOMAIN}' < /opt/nibiru/http.conf.template > "$config/http.conf"

certificate_version() {
  [ -s "$cert_dir/fullchain.pem" ] && [ -s "$cert_dir/privkey.pem" ] || return 1
  cksum "$cert_dir/fullchain.pem" "$cert_dir/privkey.pem"
}

enable_https() {
  envsubst '${NIBIRU_DOMAIN}' < /opt/nibiru/https.conf.template > "$config/https.conf"
  if ! nginx -t; then
    rm -f "$config/https.conf"
    return 1
  fi
}

loaded=''
if version=$(certificate_version) && enable_https; then
  loaded=$version
fi

(
  while sleep 5; do
    if version=$(certificate_version) && [ "$version" != "$loaded" ] && enable_https && nginx -s reload; then
      loaded=$version
      echo "Nginx loaded the TLS certificate for $NIBIRU_DOMAIN."
    fi
  done
) &

exec nginx -g 'daemon off;'
