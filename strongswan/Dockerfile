FROM alpine:3.17@sha256:8fc3dacfb6d69da8d44e42390de777e48577085db99aa4e4af35f483eb08b989
ENV VERSION="6.2.0"
ENV STRONGSWAN_SHA256="d67e527b9d5c4293e5f018e58736e2617f51a2c1761665ca1b6ff34cf3a0421c"
ENV DEV_PACKAGES_VERSIONLESS="wget bzip2 make gcc openssl-dev musl-dev linux-headers"

RUN apk add --no-cache iproute2 iputils nano curl $DEV_PACKAGES_VERSIONLESS

RUN \
    # Build native ML-KEM and ML-DSA support; no liboqs fork required.
    mkdir /strongswan-build && \
    cd /strongswan-build && \
    wget https://download.strongswan.org/strongswan-$VERSION.tar.bz2 && \
    echo "$STRONGSWAN_SHA256  strongswan-$VERSION.tar.bz2" | sha256sum -c - && \
    tar xfj strongswan-$VERSION.tar.bz2 && \
    cd strongswan-$VERSION && \
    ./configure --prefix=/usr --sysconfdir=/etc --disable-ikev1 \
    --enable-ml --enable-silent-rules && \
    make all && make install && \
    cd / && rm -R strongswan-build && \
    ln -s /usr/libexec/ipsec/charon charon

RUN apk del $DEV_PACKAGES_VERSIONLESS

# Expose IKE and NAT-T ports
EXPOSE 500 4500

ENTRYPOINT ["./charon"]
