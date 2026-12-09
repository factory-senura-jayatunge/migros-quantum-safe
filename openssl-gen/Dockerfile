FROM debian:12@sha256:1d04200c2ece1d4d75a2a6f8e11ebce7d86a2ae28b34bb2c9cbb3ee9f4953e75

ENV OPENSSL_VERSION="3.5.10"
ENV OPENSSL_SHA256="809c73022dfbda5dc7c6c6908cb838d59cbbace61c02f4e6b5cbf0b3c456ca03"
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential perl ca-certificates wget \
    && rm -rf /var/lib/apt/lists/*

# OpenSSL 3.5 LTS provides FIPS 204 ML-DSA in its default provider.
RUN mkdir /openssl-build && cd /openssl-build && \
    wget https://github.com/openssl/openssl/releases/download/openssl-$OPENSSL_VERSION/openssl-$OPENSSL_VERSION.tar.gz && \
    echo "$OPENSSL_SHA256  openssl-$OPENSSL_VERSION.tar.gz" | sha256sum -c - && \
    tar xf openssl-$OPENSSL_VERSION.tar.gz && \
    cd openssl-$OPENSSL_VERSION && \
    ./Configure --prefix=/usr/local --openssldir=/usr/local/ssl --libdir=lib && \
    make -j2 && make install_sw install_ssldirs && ldconfig && \
    cd / && rm -r /openssl-build

COPY v3.ext /v3.ext
COPY gen_certs.sh /gen_certs.sh

ENTRYPOINT ["./gen_certs.sh"]
