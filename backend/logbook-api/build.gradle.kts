// Spring Boot 실행 모듈: 컨트롤러 · 서비스 · 보안(JWT) · 설정
plugins {
    id("org.springframework.boot")
}

dependencies {
    implementation(project(":logbook-domain"))
    implementation(project(":logbook-external"))
    implementation(project(":logbook-common"))

    implementation("org.springframework.boot:spring-boot-starter-web")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.boot:spring-boot-starter-security")
    implementation("com.fasterxml.jackson.module:jackson-module-kotlin")

    // JWT
    implementation("io.jsonwebtoken:jjwt-api:0.12.6")
    runtimeOnly("io.jsonwebtoken:jjwt-impl:0.12.6")
    runtimeOnly("io.jsonwebtoken:jjwt-jackson:0.12.6")

    // DB
    runtimeOnly("com.h2database:h2")
    runtimeOnly("org.postgresql:postgresql")

    testImplementation("org.springframework.security:spring-security-test")
}

// 상대 경로(./data, ./uploads)가 예전처럼 레포 루트 기준이 되도록
tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootRun") {
    workingDir = rootProject.projectDir
}

// 선택: 프론트 빌드 결과(frontend/dist)가 있으면 jar 에 static/ 으로 포함 → 서버 하나로 배포.
// 프론트를 따로 배포(정적 호스팅)할 거면 이 블록은 지워도 된다.
val frontendDist = rootProject.file("frontend/dist")
tasks.processResources {
    from(frontendDist) { into("static") }
}
