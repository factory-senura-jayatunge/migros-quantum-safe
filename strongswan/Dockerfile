FROM alpine:3.17
ENV VERSION="6.2.0"
ENV DEV_PACKAGES_VERSIONLESS="wget bzip2 make gcc openssl-dev musl-dev linux-headers"

RUN apk add --no-cache iproute2 iputils nano curl $DEV_PACKAGES_VERSIONLESS

RUN \
    # Build native ML-KEM and ML-DSA support; no liboqs fork required.
    mkdir /strongswan-build && \
    cd /strongswan-build && \
    wget https://download.strongswan.org/strongswan-$VERSION.tar.bz2 && \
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
