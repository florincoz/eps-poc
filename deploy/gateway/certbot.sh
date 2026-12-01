#!/bin/sh
set -eu
trap 'exit 0' TERM INT

cert_dir="/etc/letsencrypt/live/$NIBIRU_DOMAIN"
mkdir -p /var/www/acme

issue_certificate() {
  set -- certonly --non-interactive --agree-tos --webroot --webroot-path /var/www/acme \
    --cert-name "$NIBIRU_DOMAIN" -d "$NIBIRU_DOMAIN" -d "dashboard.$NIBIRU_DOMAIN" -d "office.$NIBIRU_DOMAIN"
  if [ -n "${NIBIRU_CERTBOT_EMAIL:-}" ]; then
    set -- "$@" --email "$NIBIRU_CERTBOT_EMAIL"
  else
    set -- "$@" --register-unsafely-without-email
  fi
  if [ -n "${NIBIRU_ACME_SERVER:-}" ]; then
    set -- "$@" --server "$NIBIRU_ACME_SERVER"
  fi
  certbot "$@"
}

while true; do
  if [ -s "$cert_dir/fullchain.pem" ] && [ -s "$cert_dir/privkey.pem" ]; then
    certbot renew --non-interactive --cert-name "$NIBIRU_DOMAIN" || true
    delay=43200
  elif issue_certificate; then
    delay=43200
  else
    delay=300
  fi
  sleep "$delay" &
  wait "$!"
done
