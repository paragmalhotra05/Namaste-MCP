FROM kalilinux/kali-rolling

ENV DEBIAN_FRONTEND=noninteractive \
    DISPLAY=:1 \
    HOME=/home/kali

ARG KALI_MIRROR=http://mirrors.esto.network/kali

RUN printf 'Acquire::Retries "3";\n' > /etc/apt/apt.conf.d/80namaste-retries \
    && sed -i -E "s|https?://http.kali.org/kali/?|${KALI_MIRROR}|g" /etc/apt/sources.list /etc/apt/sources.list.d/*.list /etc/apt/sources.list.d/*.sources 2>/dev/null || true \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        kali-linux-core \
        xfce4 \
        xfce4-goodies \
        dbus-x11 \
        procps \
        sudo \
        x11vnc \
        xvfb \
        novnc \
        websockify \
        firefox-esr \
        ca-certificates \
        curl \
        git \
    && useradd --create-home --shell /bin/bash kali \
    && echo "kali:kali" | chpasswd \
    && usermod -aG sudo kali \
    && printf "kali ALL=(ALL) NOPASSWD:ALL\n" > /etc/sudoers.d/kali \
    && chmod 0440 /etc/sudoers.d/kali \
    && mkdir -p /home/kali/workspace \
    && chown -R kali:kali /home/kali \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

COPY docker/start-gui.sh /usr/local/bin/start-gui.sh
RUN chmod +x /usr/local/bin/start-gui.sh

EXPOSE 5900 6080
VOLUME ["/home/kali/workspace"]
ENTRYPOINT ["/usr/local/bin/start-gui.sh"]
