FROM debian:12

ENV OPENSSL_VERSION="3.5.10"
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential perl ca-certificates wget \
    && rm -rf /var/lib/apt/lists/*

# OpenSSL 3.5 LTS provides FIPS 204 ML-DSA in its default provider.
RUN mkdir /openssl-build && cd /openssl-build && \
    wget https://github.com/openssl/openssl/releases/download/openssl-$OPENSSL_VERSION/openssl-$OPENSSL_VERSION.tar.gz && \
    tar xf openssl-$OPENSSL_VERSION.tar.gz && \
    cd openssl-$OPENSSL_VERSION && \
    ./Configure --prefix=/usr/local --openssldir=/usr/local/ssl --libdir=lib && \
    make -j2 && make install_sw install_ssldirs && ldconfig && \
    cd / && rm -r /openssl-build

COPY v3.ext /v3.ext
COPY gen_certs.sh /gen_certs.sh

ENTRYPOINT ["./gen_certs.sh"]
