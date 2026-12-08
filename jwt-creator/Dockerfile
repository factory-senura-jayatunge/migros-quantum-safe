FROM eclipse-temurin:17-jdk
RUN apt-get update && apt-get install -y --no-install-recommends netcat-openbsd \
    && rm -rf /var/lib/apt/lists/*
COPY target/*-with-dependencies.jar /app.jar
COPY crypto_config.ini /
ENTRYPOINT java -jar /app.jar