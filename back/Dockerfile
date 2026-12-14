# Etapa 1: compilar el jar con el wrapper de Maven
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
# En Windows git puede dejar mvnw con fin de línea CRLF, que sh no entiende
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -DskipTests && cp target/*.jar app.jar

# Etapa 2: solo el JRE y el jar
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --home /app compras && mkdir -p /app/adjuntos && chown compras /app/adjuntos
COPY --from=build /src/app.jar app.jar
# Adentro del contenedor no hay que levantar el compose.yaml de desarrollo
ENV SPRING_DOCKER_COMPOSE_ENABLED=false \
    ADJUNTOS_DIR=/app/adjuntos
USER compras
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
