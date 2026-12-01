rootProject.name = "fishing-logbook"

// 백엔드 모듈은 backend/ 아래, 프론트(frontend/)는 npm 프로젝트로 Gradle 밖에서 관리
listOf("logbook-api", "logbook-domain", "logbook-external", "logbook-common").forEach { name ->
    include(name)
    project(":$name").projectDir = file("backend/$name")
}
