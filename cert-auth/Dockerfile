FROM eclipse-temurin:17-jdk@sha256:0a05b81b23c4695bbf6bfcd057feb642db27709891e77b97eedfd564800b4ffe
RUN apt-get update && apt-get install -y --no-install-recommends iproute2 curl \
    && rm -rf /var/lib/apt/lists/*
COPY target/*-with-dependencies.jar /app.jar
COPY crypto_config.ini /
ENTRYPOINT ip route add to 10.1.0.0/24 via 10.2.0.5 && java -jar /app.jar