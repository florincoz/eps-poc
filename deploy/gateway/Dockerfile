FROM nginx:stable-alpine AS gateway
COPY gateway.sh http.conf.template https.conf.template /opt/nibiru/
ENTRYPOINT ["/bin/sh", "/opt/nibiru/gateway.sh"]

FROM certbot/certbot:v5.10.0 AS certbot
COPY certbot.sh /opt/nibiru/certbot.sh
ENTRYPOINT ["/bin/sh", "/opt/nibiru/certbot.sh"]
