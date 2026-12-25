# Debian 13 avec systemd, comme la VM : sert au test d'installation complète (CI).
FROM debian:13

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
    && apt-get install -y --no-install-recommends systemd systemd-sysv dbus sudo git ca-certificates curl iproute2 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /bin/bash athlete

STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
