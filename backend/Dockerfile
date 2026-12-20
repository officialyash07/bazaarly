# Stage 1: Build executable JAR with Java 25
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app

COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B

COPY src/ src/
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal Java 25 runtime tuned for 512 MB free-tier containers
FROM eclipse-temurin:25-jre
WORKDIR /app

COPY --from=build /app/target/*.jar app.jar

ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:+UseSerialGC -Xmx180m -XX:MaxMetaspaceSize=220m -XX:ReservedCodeCacheSize=48m -Xss256k"
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
